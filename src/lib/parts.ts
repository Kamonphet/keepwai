import type { Attachment, Item, ItemKind } from '../types'
import { draftsFromText } from './universalSave'
import { isStored } from './media'
import { uid } from './format'

/*
 * A card holds a title, details, any number of links and any number of pictures, videos and files.
 * The first link lives in `url` and the main picture or file in `src`/`fileData` (so older cards and
 * everything that reads those keep working); the rest sit in `links` and `attachments`.
 */

export const MAIN = 'main'

/** Every link on the card, first one first. */
export function linksOf(it: Item): string[] {
  return [it.url, ...(it.links ?? [])].filter((u): u is string => !!u)
}

/** The card's own picture, video or file, if its main fields hold one. */
function mainMedia(it: Item): Attachment | null {
  const base = { id: MAIN, name: it.fileName ?? it.title, size: it.fileSize, mime: it.mime, src: it.src, data: it.fileData }
  if (it.kind === 'image' && it.src) return { ...base, kind: 'image' }
  // An online video (a YouTube link) is a link with a thumbnail, not something attached.
  if (it.kind === 'video' && (it.fileData || (isStored(it.src) && !it.url))) return { ...base, kind: 'video' }
  if (it.kind === 'file') return { ...base, kind: 'file' }
  return null
}

/** Every picture, video and file on the card, the main one first. */
export function mediaOf(it: Item): Attachment[] {
  const main = mainMedia(it)
  return [...(main ? [main] : []), ...(it.attachments ?? [])]
}

/** Rebuilds a card from its links and media, choosing the main picture and the card's kind again. */
export function withParts(it: Item, links: string[], media: Attachment[]): Item {
  const [url, ...rest] = links
  const main = media.find((m) => m.kind === 'image') ?? media[0]
  const others = media.filter((m) => m !== main).map((m) => (m.id === MAIN ? { ...m, id: uid() } : m))
  const next: Item = {
    ...it,
    url,
    links: rest.length ? rest : undefined,
    attachments: others.length ? others : undefined,
    src: undefined,
    fileData: undefined,
    fileName: undefined,
    fileSize: undefined,
    mime: undefined,
  }
  if (main) {
    Object.assign(next, { kind: main.kind, src: main.src, fileData: main.data, fileName: main.name, fileSize: main.size, mime: main.mime })
  } else if (url) {
    const d = draftsFromText(url)[0]
    Object.assign(next, { kind: d?.kind ?? 'link', src: d?.src })
  } else {
    next.kind = 'note'
  }
  if (next.url !== it.url) Object.assign(next, { preview: undefined, previewAt: undefined })
  if (next.src !== it.src) Object.assign(next, { ocrText: undefined, ocrAt: undefined })
  return next
}

/** Whether a card belongs under a kind filter: its own kind, or anything it holds. */
export function hasKind(it: Item, kind: ItemKind | 'all'): boolean {
  if (kind === 'all' || it.kind === kind) return true
  if (it.kind === 'task') return false
  if (kind === 'link') return it.kind !== 'video' && linksOf(it).length > 0
  return mediaOf(it).some((m) => m.kind === kind)
}
