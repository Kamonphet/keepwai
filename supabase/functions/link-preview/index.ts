// Link previews for Keepwai: title, description and cover image of a web page.
//
// The function fetches URLs that users supply, so it guards against being used
// to reach private networks (SSRF):
//   - http/https on the default ports only, no credentials in the URL;
//   - the host's addresses are resolved first and every private, loopback,
//     link-local, multicast or reserved address is refused;
//   - redirects are followed by hand (at most 3), each hop checked again;
//   - only text/html is read, at most 512 KB, within 6 seconds.
// Callers must be signed in (verify_jwt in supabase/config.toml) and are limited
// to 60 requests a minute each.
// A host that changes its DNS answer between the check and the fetch (DNS
// rebinding) is not fully covered; the platform's own egress rules are the backstop.

const MAX_BYTES = 512 * 1024
const TIMEOUT_MS = 6000
const MAX_REDIRECTS = 3
const RATE = { limit: 60, windowMs: 60_000 }

const allowOrigin = Deno.env.get('ALLOWED_ORIGIN') ?? '*'
const cors = {
  'Access-Control-Allow-Origin': allowOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// Rate limit --------------------------------------------------------------------

const hits = new Map<string, number[]>()

function limited(user: string) {
  const now = Date.now()
  const recent = (hits.get(user) ?? []).filter((t) => now - t < RATE.windowMs)
  recent.push(now)
  hits.set(user, recent)
  return recent.length > RATE.limit
}

/** The gateway has already verified the token; only its subject is read here. */
function userOf(req: Request) {
  try {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

// Address checks ----------------------------------------------------------------

function v4Private(ip: string) {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = p
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

function v6Private(ip: string) {
  const s = ip.toLowerCase().replace(/^\[|\]$/g, '')
  if (s === '::' || s === '::1') return true
  // IPv4 inside IPv6 (mapped, translated, NAT64): judge by the IPv4 part.
  const v4 = s.match(/(\d{1,3}(?:\.\d{1,3}){3})$/)
  if (v4) return v4Private(v4[1])
  const first = parseInt(s.split(':')[0] || '0', 16)
  return (
    (first & 0xfe00) === 0xfc00 || // fc00::/7 unique local
    (first & 0xffc0) === 0xfe80 || // fe80::/10 link-local
    (first & 0xff00) === 0xff00 || // ff00::/8 multicast
    s.startsWith('64:ff9b:') ||
    s.startsWith('::ffff:') ||
    s.startsWith('2001:db8:')
  )
}

const isV4 = (h: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(h)
const isV6 = (h: string) => h.includes(':')

async function resolve(host: string): Promise<string[]> {
  try {
    const [a, aaaa] = await Promise.all([
      Deno.resolveDns(host, 'A').catch(() => [] as string[]),
      Deno.resolveDns(host, 'AAAA').catch(() => [] as string[]),
    ])
    if (a.length || aaaa.length) return [...a, ...aaaa]
  } catch {
    // resolveDns not available here: fall through to DNS over HTTPS.
  }
  const out: string[] = []
  for (const type of ['A', 'AAAA']) {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
      headers: { accept: 'application/dns-json' },
      signal: AbortSignal.timeout(3000),
    })
    const body = (await res.json()) as { Answer?: { type: number; data: string }[] }
    for (const ans of body.Answer ?? []) if (ans.type === 1 || ans.type === 28) out.push(ans.data)
  }
  return out
}

async function checkUrl(raw: string): Promise<URL> {
  const url = new URL(raw)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('scheme')
  if (url.username || url.password) throw new Error('credentials')
  if (url.port && url.port !== '80' && url.port !== '443') throw new Error('port')
  const host = url.hostname.replace(/\.$/, '').toLowerCase()
  if (!host.includes('.') || /(^|\.)(localhost|local|internal|intranet|home|lan|corp)$/.test(host)) throw new Error('host')
  const addrs = isV4(host) || isV6(host) ? [host] : await resolve(host)
  if (!addrs.length) throw new Error('dns')
  if (addrs.some((ip) => (isV6(ip) ? v6Private(ip) : v4Private(ip)))) throw new Error('private')
  return url
}

// Fetching ----------------------------------------------------------------------

async function fetchHtml(start: string, signal: AbortSignal) {
  let url = await checkUrl(start)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': 'KeepwaiLinkPreview/1.0',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'th,en;q=0.8',
      },
    })
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get('location')
      await res.body?.cancel()
      if (!next) throw new Error('redirect')
      url = await checkUrl(new URL(next, url).href)
      continue
    }
    if (!res.ok) throw new Error(`status ${res.status}`)
    if (!(res.headers.get('content-type') ?? '').includes('html')) {
      await res.body?.cancel()
      return { url, html: '' }
    }
    const reader = res.body!.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    while (size < MAX_BYTES) {
      const { value, done } = await reader.read()
      if (done) break
      chunks.push(value)
      size += value.length
    }
    await reader.cancel().catch(() => {})
    const bytes = new Uint8Array(size)
    let at = 0
    for (const c of chunks) {
      bytes.set(c.subarray(0, Math.min(c.length, size - at)), at)
      at += c.length
    }
    return { url, html: new TextDecoder().decode(bytes) }
  }
  throw new Error('too many redirects')
}

// Parsing -----------------------------------------------------------------------

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decode(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

function meta(html: string, names: string[]) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase()
    if (!key || !names.includes(key)) continue
    const content = tag.match(/\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i)
    const v = content?.[1] ?? content?.[2]
    if (v?.trim()) return decode(v)
  }
  return undefined
}

function preview(html: string, base: URL) {
  const title = meta(html, ['og:title', 'twitter:title']) ?? decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '')
  const description = meta(html, ['og:description', 'twitter:description', 'description'])
  const site = meta(html, ['og:site_name', 'application-name'])
  let image: string | undefined
  const raw = meta(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src'])
  if (raw) {
    try {
      const u = new URL(raw, base)
      // Only https images: the app shows them directly, and http would be mixed content.
      if (u.protocol === 'https:' && u.href.length < 2048) image = u.href
    } catch {
      /* ignore a broken image URL */
    }
  }
  return {
    title: title ? title.slice(0, 200) : undefined,
    description: description?.slice(0, 300),
    site: site?.slice(0, 80),
    image,
  }
}

// Handler -----------------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  const user = userOf(req)
  if (!user) return json({ error: 'auth' }, 401)
  if (limited(user)) return json({ error: 'rate' }, 429)

  let target: string
  try {
    const body = await req.json()
    target = String(body?.url ?? '')
    if (target.length > 2048) throw new Error('long')
  } catch {
    return json({ error: 'input' }, 400)
  }

  try {
    const { url, html } = await fetchHtml(target, AbortSignal.timeout(TIMEOUT_MS))
    return json(html ? preview(html, url) : {})
  } catch {
    // Unreachable, refused or not a page: the app treats an empty answer as "no preview".
    return json({}, 200)
  }
})
