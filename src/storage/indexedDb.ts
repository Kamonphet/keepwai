import type { Board, Item, Snapshot } from '../types'
import { StorageFullError, type Repository } from './repository'
import { storedRef } from '../lib/media'
import { uid } from '../lib/format'

/*
 * One database for the app and the service worker (public/sw.js), which
 * drops shared content into `inbox`. Keep DB_NAME, DB_VERSION and the store
 * list in step with that file.
 */
export const DB_NAME = 'keepwai'
export const DB_VERSION = 1
const LEGACY_KEY = 'keepwai:v1'

export function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('boards')) db.createObjectStore('boards', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs')
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta')
      if (!db.objectStoreNames.contains('inbox')) db.createObjectStore('inbox', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

const asError = (e: DOMException | null) => (e?.name === 'QuotaExceededError' ? new StorageFullError() : (e ?? new Error('idb')))

function run(db: IDBDatabase, stores: string[], mode: IDBTransactionMode, body: (t: IDBTransaction) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode)
    t.oncomplete = () => resolve()
    t.onerror = () => reject(asError(t.error))
    t.onabort = () => reject(asError(t.error))
    body(t)
  })
}

function read<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

async function dataUrlToBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob()
}

/** Moves data saved by the old localStorage version into IndexedDB form. */
async function readLegacy(): Promise<{ snapshot: Snapshot; blobs: Map<string, Blob> } | null> {
  const raw = localStorage.getItem(LEGACY_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Snapshot
    if (!Array.isArray(parsed.boards) || !Array.isArray(parsed.items)) return null
    const blobs = new Map<string, Blob>()
    const items: Item[] = []
    for (const it of parsed.items) {
      const next = { ...it }
      if (next.src?.startsWith('/images/')) next.src = next.src.replace(/\.png$/, '.webp')
      if (next.src?.startsWith('data:')) {
        const id = uid()
        blobs.set(id, await dataUrlToBlob(next.src))
        next.src = storedRef(id)
      }
      if (next.fileData?.startsWith('data:')) {
        const id = uid()
        blobs.set(id, await dataUrlToBlob(next.fileData))
        next.fileData = storedRef(id)
      }
      items.push(next)
    }
    return { snapshot: { version: 1, boards: parsed.boards, items }, blobs }
  } catch {
    return null
  }
}

/** Content another app shared into Keepwai, parked by the service worker. */
export interface InboxEntry {
  id: string
  title: string
  text: string
  url: string
  files: File[]
  createdAt: number
}

export async function readInbox(): Promise<InboxEntry[]> {
  const db = await openDb()
  try {
    const all = await read(db.transaction('inbox').objectStore('inbox').getAll() as IDBRequest<InboxEntry[]>)
    return all.sort((a, b) => a.createdAt - b.createdAt)
  } finally {
    db.close()
  }
}

export async function clearInbox(ids: string[]) {
  const db = await openDb()
  try {
    await run(db, ['inbox'], 'readwrite', (t) => ids.forEach((id) => t.objectStore('inbox').delete(id)))
  } finally {
    db.close()
  }
}

export class IndexedDbRepository implements Repository {
  private db: Promise<IDBDatabase> = openDb()
  private loading: Promise<Snapshot | null> | null = null

  /** Shared between callers, so a one-time migration never runs twice at once. */
  load(): Promise<Snapshot | null> {
    this.loading ??= this.loadOnce()
    return this.loading
  }

  private async loadOnce(): Promise<Snapshot | null> {
    const db = await this.db
    const t = db.transaction(['boards', 'items', 'meta'], 'readonly')
    const [boards, items, initialised] = await Promise.all([
      read(t.objectStore('boards').getAll() as IDBRequest<Board[]>),
      read(t.objectStore('items').getAll() as IDBRequest<Item[]>),
      read(t.objectStore('meta').get('initialised')),
    ])
    if (initialised) return { version: 1, boards, items }

    const legacy = await readLegacy()
    if (!legacy) return null
    await this.replaceAll(legacy.snapshot, legacy.blobs)
    localStorage.removeItem(LEGACY_KEY)
    return legacy.snapshot
  }

  async saveBoard(board: Board) {
    await this.saveBoards([board])
  }

  async saveBoards(boards: Board[]) {
    const db = await this.db
    await run(db, ['boards'], 'readwrite', (t) => boards.forEach((b) => t.objectStore('boards').put(b)))
  }

  async removeBoard(id: string) {
    const db = await this.db
    const items = await read(db.transaction('items').objectStore('items').getAll() as IDBRequest<Item[]>)
    await run(db, ['boards', 'items'], 'readwrite', (t) => {
      t.objectStore('boards').delete(id)
      for (const it of items) if (it.boardId === id) t.objectStore('items').delete(it.id)
    })
  }

  async saveItems(items: Item[]) {
    const db = await this.db
    await run(db, ['items'], 'readwrite', (t) => items.forEach((it) => t.objectStore('items').put(it)))
  }

  async removeItems(ids: string[]) {
    const db = await this.db
    await run(db, ['items'], 'readwrite', (t) => ids.forEach((id) => t.objectStore('items').delete(id)))
  }

  async replaceAll(snapshot: Snapshot, blobs?: Map<string, Blob>) {
    const db = await this.db
    const stores = ['boards', 'items', 'meta', ...(blobs ? ['blobs'] : [])]
    await run(db, stores, 'readwrite', (t) => {
      t.objectStore('boards').clear()
      t.objectStore('items').clear()
      snapshot.boards.forEach((b) => t.objectStore('boards').put(b))
      snapshot.items.forEach((it) => t.objectStore('items').put(it))
      if (blobs) {
        t.objectStore('blobs').clear()
        blobs.forEach((blob, id) => t.objectStore('blobs').put(blob, id))
      }
      t.objectStore('meta').put(true, 'initialised')
    })
  }

  async putBlob(id: string, blob: Blob) {
    const db = await this.db
    await run(db, ['blobs'], 'readwrite', (t) => t.objectStore('blobs').put(blob, id))
  }

  async getBlob(id: string) {
    const db = await this.db
    return read(db.transaction('blobs').objectStore('blobs').get(id) as IDBRequest<Blob | undefined>)
  }

  /** Returns the ids it deleted. */
  async pruneBlobs(keep: Set<string>): Promise<string[]> {
    const db = await this.db
    const keys = await read(db.transaction('blobs').objectStore('blobs').getAllKeys())
    const drop = keys.filter((k) => !keep.has(String(k)))
    if (drop.length) await run(db, ['blobs'], 'readwrite', (t) => drop.forEach((k) => t.objectStore('blobs').delete(k)))
    return drop.map(String)
  }

  // Used by the sync layer, which keeps this database as its offline copy.

  async getMeta<T>(key: string): Promise<T | undefined> {
    const db = await this.db
    return read(db.transaction('meta').objectStore('meta').get(key) as IDBRequest<T | undefined>)
  }

  async setMeta(key: string, value: unknown) {
    const db = await this.db
    await run(db, ['meta'], 'readwrite', (t) => t.objectStore('meta').put(value, key))
  }

  async getBoard(id: string) {
    const db = await this.db
    return read(db.transaction('boards').objectStore('boards').get(id) as IDBRequest<Board | undefined>)
  }

  async getItem(id: string) {
    const db = await this.db
    return read(db.transaction('items').objectStore('items').get(id) as IDBRequest<Item | undefined>)
  }

  async itemIdsOfBoard(boardId: string) {
    const db = await this.db
    const items = await read(db.transaction('items').objectStore('items').getAll() as IDBRequest<Item[]>)
    return items.filter((it) => it.boardId === boardId).map((it) => it.id)
  }

  /** The stored data without the one-time migration that load() may run. */
  async readSnapshot(): Promise<Snapshot> {
    const db = await this.db
    const t = db.transaction(['boards', 'items'], 'readonly')
    const [boards, items] = await Promise.all([
      read(t.objectStore('boards').getAll() as IDBRequest<Board[]>),
      read(t.objectStore('items').getAll() as IDBRequest<Item[]>),
    ])
    return { version: 1, boards, items }
  }

  /** Keeps the blob cache: used when fresh rows arrive from the server. */
  async replaceRows(snapshot: Snapshot) {
    const db = await this.db
    await run(db, ['boards', 'items', 'meta'], 'readwrite', (t) => {
      t.objectStore('boards').clear()
      t.objectStore('items').clear()
      snapshot.boards.forEach((b) => t.objectStore('boards').put(b))
      snapshot.items.forEach((it) => t.objectStore('items').put(it))
      t.objectStore('meta').put(true, 'initialised')
    })
  }
}
