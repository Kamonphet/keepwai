import type { Board, Item } from '../types'

export const INBOX_ID = 'inbox'

export const inboxBoard = (now = Date.now()): Board => ({
  id: INBOX_ID,
  title: 'ยังไม่จัด',
  hue: 262,
  status: 'active',
  createdAt: now,
  updatedAt: now,
  system: 'inbox',
})

/** `#word` in Thai or English: letters, combining marks (Thai vowels and tones), digits, _ and -. */
const TAG_RE = /(?:^|[\s(])#([\p{L}\p{M}\p{N}_-]{1,40})/gu

export const normTag = (t: string) => t.toLocaleLowerCase('th').normalize('NFC')

/** Every tag written in an item's title or note, lower-cased and without duplicates. */
export function tagsOf(item: Pick<Item, 'title' | 'body'>): string[] {
  const out = new Set<string>()
  for (const text of [item.title, item.body]) {
    if (!text) continue
    for (const m of text.matchAll(TAG_RE)) out.add(normTag(m[1]))
  }
  return [...out]
}

/** Tags by how many items use them, most used first. */
export function tagCounts(items: Item[]): [string, number][] {
  const c = new Map<string, number>()
  for (const it of items) for (const t of tagsOf(it)) c.set(t, (c.get(t) ?? 0) + 1)
  return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
}

/** Pinned first, then newest first. */
export function byPinThenNew(a: Item, b: Item) {
  return Number(!!b.pinned) - Number(!!a.pinned) || b.createdAt - a.createdAt
}
