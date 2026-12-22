import type { SupabaseClient } from '@supabase/supabase-js'
import type { Board, Item, Snapshot } from '../types'
import type { Repository } from './repository'
import { IndexedDbRepository } from './indexedDb'
import { MEDIA_BUCKET } from '../sync/client'
import { snapshotBlobIds } from '../lib/media'

/*
 * Local-first sync. Every write lands in IndexedDB at once (so the app works
 * offline) and its key joins an outbox of rows that still need sending. The
 * outbox holds only keys; flushing reads the row's current local value, so a
 * row changed ten times is sent once, and a row that is gone is deleted on the
 * server. load() sends the outbox first, then takes the server's rows.
 */

type Key = `board:${string}` | `item:${string}` | `blob:${string}`
export type SyncState = 'synced' | 'pending' | 'offline' | 'error'

const OUTBOX = 'outbox'
const PAGE = 1000
const FLUSH_DELAY = 600

/** The server's rows, with this device's version wherever a change has not been sent yet. */
function keepPending(remote: Snapshot, local: Snapshot, pending: Set<string>): Snapshot {
  const merge = <T extends { id: string }>(prefix: 'board' | 'item', theirs: T[], ours: T[], newer: (a: T, b: T) => boolean) => {
    const mine = new Map(ours.map((r) => [r.id, r]))
    const out = new Map(theirs.map((r) => [r.id, r]))
    for (const [id, server] of out) {
      const here = mine.get(id)
      if (pending.has(`${prefix}:${id}`)) {
        if (here) out.set(id, here)
        else out.delete(id)
      } else if (here && newer(here, server)) out.set(id, here)
    }
    for (const [id, here] of mine) if (!out.has(id) && pending.has(`${prefix}:${id}`)) out.set(id, here)
    return [...out.values()]
  }
  return {
    ...remote,
    boards: merge('board', remote.boards, local.boards, (a, b) => a.updatedAt > b.updatedAt),
    items: merge('item', remote.items, local.items, () => false),
  }
}

export class SupabaseRepository implements Repository {
  readonly local = new IndexedDbRepository()
  private flushing: Promise<void> | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private listeners = new Set<(s: SyncState, pending: number) => void>()
  private loading: Promise<Snapshot | null> | null = null
  /** Outbox reads and writes run one after another so no key is lost. */
  private queue: Promise<unknown> = Promise.resolve()
  /** True once the last load came from the server, not this device's copy. */
  private fresh = false

  constructor(
    private db: SupabaseClient,
    readonly userId: string,
  ) {
    window.addEventListener('online', this.onOnline)
  }

  dispose() {
    window.removeEventListener('online', this.onOnline)
    clearTimeout(this.timer)
    this.listeners.clear()
  }

  private onOnline = () => void this.flush().catch(() => {})

  onStatus(fn: (s: SyncState, pending: number) => void) {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }

  private emit(s: SyncState, pending: number) {
    this.listeners.forEach((fn) => fn(s, pending))
  }

  // Outbox -------------------------------------------------------------------

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn)
    this.queue = run.catch(() => {})
    return run
  }

  private async mark(keys: Key[]) {
    if (!keys.length) return
    const size = await this.serial(async () => {
      const box = new Set((await this.local.getMeta<string[]>(OUTBOX)) ?? [])
      keys.forEach((k) => box.add(k))
      await this.local.setMeta(OUTBOX, [...box])
      return box.size
    })
    this.emit(navigator.onLine ? 'pending' : 'offline', size)
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush().catch(() => {}), FLUSH_DELAY)
  }

  /** Sends every pending change. Concurrent callers share one run. */
  flush(): Promise<void> {
    this.flushing ??= this.flushOnce().finally(() => (this.flushing = null))
    return this.flushing
  }

  private async flushOnce() {
    let keys = (await this.local.getMeta<Key[]>(OUTBOX)) ?? []
    if (!keys.length) return this.emit('synced', 0)
    if (!navigator.onLine) return this.emit('offline', keys.length)

    try {
      const boardIds = keys.filter((k) => k.startsWith('board:')).map((k) => k.slice(6))
      const itemIds = keys.filter((k) => k.startsWith('item:')).map((k) => k.slice(5))
      const blobIds = keys.filter((k) => k.startsWith('blob:')).map((k) => k.slice(5))

      // Files first, then boards, then items: a row never arrives before what it points to.
      for (const id of blobIds) await this.syncBlob(id)
      await this.syncRows('boards', boardIds, (id) => this.local.getBoard(id), (b: Board) => ({ id: b.id, data: b }))
      await this.syncRows('items', itemIds, (id) => this.local.getItem(id), (it: Item) => ({ id: it.id, board_id: it.boardId, data: it }))

      // Only the keys sent are cleared; changes made meanwhile stay queued.
      const sent = new Set(keys)
      keys = await this.serial(async () => {
        const left = ((await this.local.getMeta<Key[]>(OUTBOX)) ?? []).filter((k) => !sent.has(k))
        await this.local.setMeta(OUTBOX, left)
        return left
      })
      this.emit(keys.length ? 'pending' : 'synced', keys.length)
    } catch (err) {
      this.emit(navigator.onLine ? 'error' : 'offline', keys.length)
      throw err
    }
  }

  private async syncRows<T>(
    table: 'boards' | 'items',
    ids: string[],
    get: (id: string) => Promise<T | undefined>,
    row: (v: T) => Record<string, unknown>,
  ) {
    if (!ids.length) return
    const present: Record<string, unknown>[] = []
    const gone: string[] = []
    for (const id of ids) {
      const v = await get(id)
      if (v) present.push({ user_id: this.userId, ...row(v) })
      else gone.push(id)
    }
    for (let i = 0; i < present.length; i += 500) {
      const { error } = await this.db.from(table).upsert(present.slice(i, i + 500), { onConflict: 'user_id,id' })
      if (error) throw error
    }
    for (let i = 0; i < gone.length; i += 200) {
      const { error } = await this.db.from(table).delete().eq('user_id', this.userId).in('id', gone.slice(i, i + 200))
      if (error) throw error
    }
  }

  private path = (id: string) => `${this.userId}/${id}`

  private async syncBlob(id: string) {
    const blob = await this.local.getBlob(id)
    const bucket = this.db.storage.from(MEDIA_BUCKET)
    if (blob) {
      const { error } = await bucket.upload(this.path(id), blob, {
        upsert: true,
        contentType: blob.type || 'application/octet-stream',
      })
      if (error) throw error
    } else {
      const { error } = await bucket.remove([this.path(id)])
      if (error) throw error
    }
  }

  // Reading ------------------------------------------------------------------

  private async fetchAll(table: 'boards' | 'items') {
    const rows: { data: Board | Item }[] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.db
        .from(table)
        .select('data')
        .eq('user_id', this.userId)
        .order('id')
        .range(from, from + PAGE - 1)
      if (error) throw error
      rows.push(...(data as { data: Board | Item }[]))
      if (data.length < PAGE) return rows.map((r) => r.data)
    }
  }

  /** Whether the account has any boards yet (used before the first sync on a device). */
  async remoteIsEmpty() {
    const { count, error } = await this.db.from('boards').select('id', { count: 'exact', head: true }).eq('user_id', this.userId)
    if (error) throw error
    return !count
  }

  load(): Promise<Snapshot | null> {
    this.loading ??= this.loadOnce().finally(() => (this.loading = null))
    return this.loading
  }

  private async loadOnce(): Promise<Snapshot | null> {
    try {
      await this.flush()
      const [boards, items] = await Promise.all([this.fetchAll('boards'), this.fetchAll('items')])
      if (!boards.length) return null
      const remote: Snapshot = { version: 1, boards: boards as Board[], items: items as Item[] }
      // Changes made on this device while the rows were on their way (a cover picked while the window
      // was away, say) are still queued: keep them instead of writing the server's older copy over them.
      const snap = await this.serial(async () => {
        const pending = new Set((await this.local.getMeta<Key[]>(OUTBOX)) ?? [])
        const merged = keepPending(remote, await this.local.readSnapshot(), pending)
        await this.local.replaceRows(merged)
        return merged
      })
      this.fresh = true
      return snap
    } catch {
      this.fresh = false
      // Offline or the server is unreachable: carry on with this device's copy.
      const snap = await this.local.readSnapshot()
      return snap.boards.length ? snap : null
    }
  }

  // Writing ------------------------------------------------------------------

  async saveBoard(board: Board) {
    await this.saveBoards([board])
  }

  async saveBoards(boards: Board[]) {
    await this.local.saveBoards(boards)
    await this.mark(boards.map((b) => `board:${b.id}` as const))
  }

  async removeBoard(id: string) {
    const itemIds = await this.local.itemIdsOfBoard(id)
    await this.local.removeBoard(id)
    await this.mark([...itemIds.map((i) => `item:${i}` as const), `board:${id}`])
  }

  async saveItems(items: Item[]) {
    await this.local.saveItems(items)
    await this.mark(items.map((it) => `item:${it.id}` as const))
  }

  async removeItems(ids: string[]) {
    await this.local.removeItems(ids)
    await this.mark(ids.map((id) => `item:${id}` as const))
  }

  /** Makes the account hold exactly this data (import, or the first upload from a device). */
  async replaceAll(snapshot: Snapshot, blobs?: Map<string, Blob>) {
    const before = await this.local.readSnapshot()
    await this.local.replaceAll(snapshot, blobs)
    const keep = new Set([...snapshot.boards.map((b) => b.id), ...snapshot.items.map((i) => i.id)])
    const keys: Key[] = [
      ...snapshot.boards.map((b) => `board:${b.id}` as const),
      ...snapshot.items.map((i) => `item:${i.id}` as const),
      // Rows that existed before and are not in the new data are deleted.
      ...before.boards.filter((b) => !keep.has(b.id)).map((b) => `board:${b.id}` as const),
      ...before.items.filter((i) => !keep.has(i.id)).map((i) => `item:${i.id}` as const),
      ...[...(blobs?.keys() ?? [])].map((id) => `blob:${id}` as const),
    ]
    await this.mark(keys)
    await this.flush()
  }

  /** Sends everything this device holds, for the first sign-in to an empty account. */
  async adoptLocal() {
    const snap = await this.local.readSnapshot()
    await this.mark([
      ...snap.boards.map((b) => `board:${b.id}` as const),
      ...snap.items.map((i) => `item:${i.id}` as const),
      ...[...snapshotBlobIds(snap)].map((id) => `blob:${id}` as const),
    ])
    await this.flush()
  }

  /** Forgets changes queued for another account. */
  async clearOutbox() {
    await this.serial(() => this.local.setMeta(OUTBOX, []))
  }

  async pendingCount() {
    return ((await this.local.getMeta<Key[]>(OUTBOX)) ?? []).length
  }

  async putBlob(id: string, blob: Blob) {
    await this.local.putBlob(id, blob)
    await this.mark([`blob:${id}`])
  }

  /** From this device if it has the file, otherwise downloaded once and kept. */
  async getBlob(id: string) {
    const hit = await this.local.getBlob(id)
    if (hit || !navigator.onLine) return hit
    const { data, error } = await this.db.storage.from(MEDIA_BUCKET).download(this.path(id))
    if (error || !data) return undefined
    await this.local.putBlob(id, data).catch(() => {})
    return data
  }

  async pruneBlobs(keep: Set<string>) {
    const dropped = await this.local.pruneBlobs(keep)
    await this.mark(dropped.map((id) => `blob:${id}` as const))
    // Files on the server no item points to, from items deleted elsewhere. Only with data fresh
    // from the server, and only day-old files, so an upload still on its way from another device is safe.
    if (!this.fresh || !navigator.onLine) return
    const { data } = await this.db.storage.from(MEDIA_BUCKET).list(this.userId, { limit: 1000 })
    const dayAgo = Date.now() - 86_400_000
    const orphans = (data ?? [])
      .filter((o) => !keep.has(o.name) && o.created_at && Date.parse(o.created_at) < dayAgo)
      .map((o) => o.name)
    if (orphans.length) await this.db.storage.from(MEDIA_BUCKET).remove(orphans.map(this.path))
  }
}
