import { useEffect, useState } from 'react'
import type { Board, Item } from '../types'

/** Item fields that point into the local blob store start with this. */
export const STORED = 'idb:'

export const isStored = (ref?: string): ref is string => !!ref?.startsWith(STORED)
export const storedId = (ref: string) => ref.slice(STORED.length)
export const storedRef = (id: string) => STORED + id

/** Every blob id an item depends on. */
export function blobIdsOf(item: Item): string[] {
  return [item.src, item.fileData, ...(item.attachments ?? []).flatMap((a) => [a.src, a.data])].filter(isStored).map(storedId)
}

/** Every blob id a snapshot depends on: card files and board covers. */
export function snapshotBlobIds(s: { boards: Board[]; items: Item[] }): Set<string> {
  return new Set([...s.items.flatMap(blobIdsOf), ...s.boards.map((b) => b.cover).filter(isStored).map(storedId)])
}

type BlobSource = (id: string) => Promise<Blob | undefined>
let source: BlobSource | null = null

/** The store hands its repository's blob reader over once it is ready. */
export function setBlobSource(fn: BlobSource) {
  source = fn
}

// Image URLs are small and reused across cards, so they live for the session.
const urls = new Map<string, string>()
const pending = new Map<string, Promise<string | undefined>>()

/** Lets a freshly saved blob render before the write finishes. */
export function primeMedia(id: string, blob: Blob) {
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob))
}

function resolve(ref: string): Promise<string | undefined> {
  const id = storedId(ref)
  const hit = urls.get(id)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(id)
  if (!p) {
    p = (source?.(id) ?? Promise.resolve(undefined)).then((blob) => {
      pending.delete(id)
      if (!blob) return undefined
      const url = URL.createObjectURL(blob)
      urls.set(id, url)
      return url
    })
    pending.set(id, p)
  }
  return p
}

/** Turns an item's `src` into something an <img> can show. */
export function useMediaUrl(ref?: string): string | undefined {
  const stored = isStored(ref)
  const [url, setUrl] = useState<string | undefined>(() => (stored ? urls.get(storedId(ref!)) : undefined))

  useEffect(() => {
    if (!stored) return
    let alive = true
    resolve(ref!).then((u) => alive && setUrl(u))
    return () => {
      alive = false
    }
  }, [ref, stored])

  return stored ? url : ref
}

/**
 * A one-off URL for large bytes (videos, files). The caller revokes it, so a
 * long session does not keep every opened video in memory.
 */
export function useBlobUrlOnce(ref?: string): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!isStored(ref)) return
    let made: string | undefined
    let alive = true
    source?.(storedId(ref)).then((blob) => {
      if (!alive || !blob) return
      made = URL.createObjectURL(blob)
      setUrl(made)
    })
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
      setUrl(undefined)
    }
  }, [ref])
  return url
}

/** Saves a stored file to the user's downloads. */
export async function downloadStored(ref: string, fileName = 'file') {
  const blob = await source?.(storedId(ref))
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}
