import { INBOX_ID, inboxBoard } from './tags'
import type { Attachment, Board, BoardStatus, Item, ItemKind, LinkPreview, Snapshot } from '../types'
import { isStored, snapshotBlobIds, storedId } from './media'
import { dateKey } from './format'

const FORMAT = 1
const KINDS: ItemKind[] = ['image', 'video', 'file', 'link', 'note', 'task']
const STATUSES: BoardStatus[] = ['active', 'archived', 'trashed']
/** Backups above this are refused before parsing, to keep the tab responsive. */
export const MAX_BACKUP_BYTES = 500 * 1024 * 1024

interface BackupFile {
  app: 'keepwai'
  format: number
  exportedAt: number
  boards: Board[]
  items: Item[]
  /** Blob id → data URL. */
  blobs: Record<string, string>
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export async function exportBackup(snapshot: Snapshot, getBlob: (id: string) => Promise<Blob | undefined>): Promise<Blob> {
  const blobs: Record<string, string> = {}
  for (const id of snapshotBlobIds(snapshot)) {
    const blob = await getBlob(id)
    if (blob) blobs[id] = await toDataUrl(blob)
  }
  const file: BackupFile = { app: 'keepwai', format: FORMAT, exportedAt: Date.now(), boards: snapshot.boards, items: snapshot.items, blobs }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

export function backupFileName(now = new Date()) {
  return `keepwai-backup-${dateKey(now)}.json`
}

export class BackupError extends Error {}

/* ---- Import: the file comes from outside, so nothing in it is trusted. ---- */

const str = (v: unknown, max = 5000): string | undefined => (typeof v === 'string' ? v.slice(0, max) : undefined)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const ID_RE = /^[\w-]{1,80}$/

/** Only web links; this blocks `javascript:` and other schemes from reaching an href. */
function webUrl(v: unknown): string | undefined {
  const s = str(v, 4000)
  if (!s) return undefined
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}

/** Image sources: the app's own images, stored blobs, or web images. */
function imageSrc(v: unknown, blobIds: Set<string>): string | undefined {
  const s = str(v, 4000)
  if (!s) return undefined
  if (/^\/images\/[\w-]+\.(webp|png|jpe?g)$/.test(s)) return s
  if (isStored(s)) return blobIds.has(storedId(s)) ? s : undefined
  return webUrl(s)
}

function cleanBoard(raw: unknown, blobIds: Set<string>): Board | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = str(r.id, 80)
  const title = str(r.title, 120)?.trim()
  if (!id || !ID_RE.test(id) || !title) return null
  const status = STATUSES.includes(r.status as BoardStatus) ? (r.status as BoardStatus) : 'active'
  const now = Date.now()
  return {
    id,
    title,
    description: str(r.description, 300),
    hue: Math.round(num(r.hue) ?? 262) % 360,
    cover: typeof r.cover === 'string' && isStored(r.cover) && blobIds.has(storedId(r.cover)) ? r.cover : undefined,
    status,
    createdAt: num(r.createdAt) ?? now,
    updatedAt: num(r.updatedAt) ?? now,
    order: num(r.order),
    system: id === INBOX_ID ? 'inbox' : undefined,
  }
}

function cleanItem(raw: unknown, boardIds: Set<string>, blobIds: Set<string>): Item | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = str(r.id, 80)
  const boardId = str(r.boardId, 80)
  const kind = r.kind as ItemKind
  const title = str(r.title, 500)?.trim()
  if (!id || !ID_RE.test(id) || !boardId || !boardIds.has(boardId) || !KINDS.includes(kind) || !title) return null
  const fileData = str(r.fileData, 100)
  const due = str(r.due, 10)
  return {
    id,
    boardId,
    kind,
    title,
    url: webUrl(r.url),
    src: imageSrc(r.src, blobIds),
    body: str(r.body, 100_000),
    links: cleanLinks(r.links),
    attachments: cleanAttachments(r.attachments, blobIds),
    fileName: str(r.fileName, 255),
    fileSize: num(r.fileSize),
    mime: str(r.mime, 120),
    fileData: fileData && isStored(fileData) && blobIds.has(storedId(fileData)) ? fileData : undefined,
    done: r.done === true ? true : r.done === false ? false : undefined,
    due: due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : undefined,
    order: num(r.order),
    pinned: r.pinned === true || undefined,
    ocrText: str(r.ocrText, 20_000),
    ocrAt: num(r.ocrAt),
    preview: cleanPreview(r.preview),
    previewAt: num(r.previewAt),
    createdAt: num(r.createdAt) ?? Date.now(),
  }
}

function cleanLinks(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out = raw.slice(0, 100).map(webUrl).filter((u): u is string => !!u)
  return out.length ? out : undefined
}

function cleanAttachments(raw: unknown, blobIds: Set<string>): Attachment[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: Attachment[] = []
  for (const a of raw.slice(0, 200)) {
    if (!a || typeof a !== 'object') continue
    const r = a as Record<string, unknown>
    const id = str(r.id, 80)
    const kind = r.kind
    if (!id || !ID_RE.test(id) || (kind !== 'image' && kind !== 'video' && kind !== 'file')) continue
    const data = str(r.data, 100)
    out.push({
      id,
      kind,
      name: str(r.name, 255) ?? 'ไฟล์',
      size: num(r.size),
      mime: str(r.mime, 120),
      src: imageSrc(r.src, blobIds),
      data: data && isStored(data) && blobIds.has(storedId(data)) ? data : undefined,
    })
  }
  return out.length ? out : undefined
}

function cleanPreview(raw: unknown): LinkPreview | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const image = str(r.image, 2048)
  const out: LinkPreview = {
    description: str(r.description, 300),
    site: str(r.site, 80),
    image: image && /^https:\/\//i.test(image) ? image : undefined,
  }
  return out.description || out.site || out.image ? out : undefined
}

const DATA_URL_RE = /^data:([\w.+-]+\/[\w.+-]+)?;base64,/

export async function readBackup(file: File): Promise<{ snapshot: Snapshot; blobs: Map<string, Blob> }> {
  if (file.size > MAX_BACKUP_BYTES) throw new BackupError('ไฟล์ใหญ่เกินไป')
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new BackupError('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ Keepwai')
  }
  const p = parsed as Partial<BackupFile>
  if (!p || p.app !== 'keepwai' || !Array.isArray(p.boards) || !Array.isArray(p.items)) {
    throw new BackupError('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ Keepwai')
  }
  if (typeof p.format !== 'number' || p.format > FORMAT) throw new BackupError('ไฟล์นี้มาจาก Keepwai รุ่นใหม่กว่า')

  const blobs = new Map<string, Blob>()
  const rawBlobs = p.blobs && typeof p.blobs === 'object' ? p.blobs : {}
  for (const [id, value] of Object.entries(rawBlobs)) {
    if (!ID_RE.test(id) || typeof value !== 'string' || !DATA_URL_RE.test(value)) continue
    try {
      const blob = await (await fetch(value)).blob()
      // Anything that is not media is kept as opaque bytes, so it can never be rendered as a page.
      const type = /^(image\/(png|jpeg|webp|gif|avif)|video\/[\w.+-]+)$/.test(blob.type) ? blob.type : 'application/octet-stream'
      blobs.set(id, blob.type === type ? blob : new Blob([blob], { type }))
    } catch {
      /* skip a damaged entry */
    }
  }

  const blobIds = new Set(blobs.keys())
  const seen = new Set<string>()
  const boards = p.boards.map((b) => cleanBoard(b, blobIds)).filter((b): b is Board => !!b && !seen.has(b.id) && !!seen.add(b.id))
  if (!seen.has(INBOX_ID)) boards.push(inboxBoard())
  const boardIds = new Set(boards.map((b) => b.id))
  const seenItems = new Set<string>()
  const items = p.items
    .map((it) => cleanItem(it, boardIds, blobIds))
    .filter((it): it is Item => !!it && !seenItems.has(it.id) && !!seenItems.add(it.id))

  if (!boards.length) throw new BackupError('ไม่พบบอร์ดในไฟล์นี้')
  return { snapshot: { version: 1, boards, items }, blobs }
}
