import type { Board, Item, Snapshot } from '../types'

/**
 * Every read and write goes through this interface. The app ships with the
 * IndexedDB implementation in ./indexedDb; a Supabase or Firebase version
 * implements the same methods against `boards` and `items` tables (or
 * collections) with the same field names, and a storage bucket for blobs.
 */
export interface Repository {
  load(): Promise<Snapshot | null>
  saveBoard(board: Board): Promise<void>
  saveBoards(boards: Board[]): Promise<void>
  removeBoard(id: string): Promise<void>
  saveItems(items: Item[]): Promise<void>
  removeItems(ids: string[]): Promise<void>
  /** Replaces everything. When `blobs` is given, the blob store is replaced too. */
  replaceAll(snapshot: Snapshot, blobs?: Map<string, Blob>): Promise<void>
  putBlob(id: string, blob: Blob): Promise<void>
  getBlob(id: string): Promise<Blob | undefined>
  /** Deletes every stored blob whose id is not in `keep`. */
  pruneBlobs(keep: Set<string>): Promise<unknown>
}

export class StorageFullError extends Error {
  constructor() {
    super('storage-full')
  }
}
