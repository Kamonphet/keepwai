// Morning reminder: one push per device for users with tasks due today or late.
// Called by pg_cron (supabase/cron.sql) with the shared secret in x-cron-secret;
// anyone without it gets 401. Runs with the service role to read every user's
// due tasks through public.due_reminders().

import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const secret = Deno.env.get('CRON_SECRET') ?? ''

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:change-me@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
  Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
)

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

/** Constant-time comparison, so the secret cannot be guessed byte by byte. */
function sameSecret(given: string) {
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(secret)
  if (!secret || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !sameSecret(req.headers.get('x-cron-secret') ?? '')) return new Response('unauthorized', { status: 401 })

  // Due dates are kept as local dates; the app is used in Thailand.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date())
  const { data: due, error } = await admin.rpc('due_reminders', { today })
  if (error) return new Response(error.message, { status: 500 })

  let sent = 0
  let removed = 0
  for (const row of (due ?? []) as { user_id: string; total: number; titles: string[] }[]) {
    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', row.user_id)
    const payload = JSON.stringify({
      title: row.total === 1 ? row.titles[0] : `งานถึงกำหนด ${row.total} รายการ`,
      body: row.total === 1 ? 'ถึงกำหนดแล้ววันนี้' : row.titles.map((t) => `• ${t}`).join('\n'),
      url: '/#/',
    })
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600 })
        sent++
      } catch (err) {
        // 404/410: the browser dropped this subscription, so stop sending to it.
        const code = (err as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) {
          await admin.from('push_subscriptions').delete().eq('user_id', row.user_id).eq('endpoint', s.endpoint)
          removed++
        }
      }
    }
  }
  return Response.json({ users: due?.length ?? 0, sent, removed })
})
