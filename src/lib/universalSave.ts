import type { Attachment, Item } from '../types'
import { hostOf, uid } from './format'
import { storedRef } from './media'

export type Draft = Omit<Item, 'id' | 'boardId' | 'createdAt'> & {
  /** Bytes still to be stored: the image itself, or the original video/file. */
  blob?: Blob
  /** A video's poster frame, stored separately so cards stay light. */
  poster?: Blob
  /** More pictures, videos and files kept on the same card. */
  extras?: Draft[]
}

const URL_RE = /^https?:\/\/\S+$/i
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i
const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|facebook\.com\/watch)/i
const TASK_RE = /^\s*(?:[-*]\s*)?\[( |x|X)?\]\s+(.+)$/

/** Files at or below this size keep their bytes so they can be opened later. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024
const MAX_IMAGE_EDGE = 1400

function youtubeId(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.hostname.endsWith('youtu.be')) return u.pathname.slice(1) || null
    if (u.hostname.endsWith('youtube.com')) {
      if (u.pathname.startsWith('/shorts/')) return u.pathname.split('/')[2] ?? null
      return u.searchParams.get('v')
    }
  } catch {
    /* not a URL */
  }
  return null
}

function titleFromUrl(url: string): string {
  try {
    const u = new URL(url)
    const last = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() ?? '')
    const pretty = last.replace(/[-_]+/g, ' ').replace(/\.\w+$/, '').trim()
    const generic = /^(watch|index|home|default|view|p|v|s)$/i.test(pretty) || /^\d+$/.test(pretty) || pretty.length < 3
    return pretty && !generic ? `${pretty} — ${hostOf(url)}` : hostOf(url)
  } catch {
    return url
  }
}

/** Turns pasted or typed text into one or more drafts. */
export function draftsFromText(text: string): Draft[] {
  const trimmed = text.trim()
  if (!trimmed) return []

  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

  // A checklist: every line looks like "- [ ] something".
  if (lines.every((l) => TASK_RE.test(l))) {
    return lines.map((l) => {
      const m = l.match(TASK_RE)!
      return { kind: 'task', title: m[2].trim(), done: (m[1] ?? '').toLowerCase() === 'x' }
    })
  }

  // One or more bare links.
  if (lines.every((l) => URL_RE.test(l))) {
    return lines.map((url): Draft => {
      if (IMAGE_EXT.test(url)) return { kind: 'image', title: titleFromUrl(url), src: url, url }
      if (VIDEO_HOSTS.test(url)) {
        const id = youtubeId(url)
        const site = hostOf(url).split('.').slice(-2, -1)[0] ?? 'วิดีโอ'
        const named = { youtube: 'YouTube', youtu: 'YouTube', vimeo: 'Vimeo', tiktok: 'TikTok', facebook: 'Facebook' }[site] ?? site
        return {
          kind: 'video',
          title: id ? `วิดีโอจาก ${named}` : titleFromUrl(url),
          url,
          src: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined,
        }
      }
      return { kind: 'link', title: titleFromUrl(url), url }
    })
  }

  const [first, ...rest] = lines
  const title = first.length > 70 ? first.slice(0, 68).trimEnd() + '…' : first
  return [{ kind: 'note', title, body: rest.length || first.length > 70 ? trimmed : undefined }]
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

export async function shrinkImage(file: File, maxEdge = MAX_IMAGE_EDGE, quality = 0.82): Promise<Blob> {
  // SVGs are text, and GIFs would lose their animation on a canvas.
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') return file
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const webp = await canvasBlob(canvas, 'image/webp', quality)
  if (webp?.type === 'image/webp') return webp
  return (await canvasBlob(canvas, 'image/jpeg', quality)) ?? file
}

async function videoPoster(file: File): Promise<Blob | undefined> {
  const url = URL.createObjectURL(file)
  try {
    const video = document.createElement('video')
    video.muted = true
    video.preload = 'metadata'
    video.src = url
    await new Promise<void>((res, rej) => {
      video.onloadeddata = () => res()
      video.onerror = () => rej(new Error('video'))
    })
    video.currentTime = Math.min(1, (video.duration || 2) / 3)
    await new Promise<void>((res) => (video.onseeked = () => res()))
    const scale = Math.min(1, 900 / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
    return (await canvasBlob(canvas, 'image/jpeg', 0.78)) ?? undefined
  } catch {
    return undefined
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Reads a dropped, pasted or shared file. `src` holds a temporary object URL
 * for the preview chip; the store swaps it for a stored reference on save.
 */
export async function draftFromFile(file: File): Promise<Draft> {
  const base = { title: file.name.replace(/\.\w+$/, ''), fileName: file.name, fileSize: file.size, mime: file.type }
  const keep = file.size <= MAX_FILE_BYTES ? file : undefined
  if (file.type.startsWith('image/')) {
    const blob = await shrinkImage(file)
    return { ...base, kind: 'image', blob, src: URL.createObjectURL(blob) }
  }
  if (file.type.startsWith('video/')) {
    const poster = await videoPoster(file)
    return { ...base, kind: 'video', blob: keep, poster, src: poster && URL.createObjectURL(poster) }
  }
  return { ...base, title: file.name, kind: 'file', blob: keep }
}

export async function draftsFromDataTransfer(dt: DataTransfer): Promise<Draft[]> {
  const files = [...dt.files]
  if (files.length) return Promise.all(files.map(draftFromFile))
  const uri = dt.getData('text/uri-list')
  return draftsFromText(uri || dt.getData('text/plain'))
}

/**
 * Builds the item and lists the blobs it still needs written. Stored
 * references are assigned up front so the item never holds a temporary URL.
 */
export function toItem(draft: Draft, boardId: string, offset = 0): { item: Item; blobs: [string, Blob][] } {
  const { blob, poster, extras, ...rest } = draft
  const item: Item = { ...rest, id: uid(), boardId, createdAt: Date.now() + offset }
  const blobs: [string, Blob][] = []
  if (rest.src?.startsWith('blob:')) item.src = undefined
  if (draft.kind === 'image' && blob) {
    const id = uid()
    blobs.push([id, blob])
    item.src = storedRef(id)
  } else if (blob) {
    const id = uid()
    blobs.push([id, blob])
    item.fileData = storedRef(id)
  }
  if (poster) {
    const id = uid()
    blobs.push([id, poster])
    item.src = storedRef(id)
  }
  if (extras?.length) {
    item.attachments = extras.map((d) => {
      const a = toAttachment(d)
      blobs.push(...a.blobs)
      return a.attachment
    })
  }
  return { item, blobs }
}

/** A picked file as something attached to a card, with the blobs it still needs written. */
export function toAttachment(d: Draft): { attachment: Attachment; blobs: [string, Blob][] } {
  const blobs: [string, Blob][] = []
  const kind = d.kind === 'image' || d.kind === 'video' ? d.kind : 'file'
  const attachment: Attachment = { id: uid(), kind, name: d.fileName ?? d.title, size: d.fileSize, mime: d.mime }
  const keep = (b: Blob) => {
    const id = uid()
    blobs.push([id, b])
    return storedRef(id)
  }
  if (kind === 'image' && d.blob) attachment.src = keep(d.blob)
  else if (d.blob) attachment.data = keep(d.blob)
  if (d.poster) attachment.src = keep(d.poster)
  return { attachment, blobs }
}
