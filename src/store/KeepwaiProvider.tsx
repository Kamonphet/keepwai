import { celebrate } from '../lib/celebrate'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Board, BoardStatus, Item, Snapshot } from '../types'
import { StorageFullError, type Repository } from '../storage/repository'
import { IndexedDbRepository } from '../storage/indexedDb'
import { uid } from '../lib/format'
import { primeMedia, setBlobSource, snapshotBlobIds, storedRef } from '../lib/media'
import { draftFromFile, shrinkImage, toAttachment, toItem, type Draft } from '../lib/universalSave'
import { linksOf, mediaOf, withParts } from '../lib/parts'
import { INBOX_ID, inboxBoard } from '../lib/tags'

export interface Toast {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
}

export interface StorageInfo {
  used: number
  quota: number
}

interface Store {
  ready: boolean
  boards: Board[]
  items: Item[]
  storage: StorageInfo | null
  toast: Toast | null
  dismissToast: () => void
  notify: (t: Omit<Toast, 'id'>) => void
  createBoard: (title: string, hue: number, description?: string) => Board
  updateBoard: (id: string, patch: Partial<Pick<Board, 'title' | 'description' | 'hue' | 'cover'>>) => void
  /** Shrinks the picture and makes it the board's cover; null removes the cover. */
  setBoardCover: (id: string, file: File | null) => Promise<void>
  setBoardStatus: (id: string, status: BoardStatus) => void
  deleteBoardForever: (id: string) => void
  emptyTrash: () => void
  addDrafts: (boardId: string, drafts: Draft[]) => Item[]
  toggleTask: (id: string) => void
  updateItem: (id: string, patch: Partial<Item>) => void
  /** Adds pictures, videos or files to a card. */
  attachFiles: (id: string, files: File[]) => Promise<void>
  moveItem: (id: string, boardId: string) => void
  moveItems: (ids: string[], boardId: string) => void
  removeItem: (id: string) => void
  removeItems: (ids: string[]) => void
  setPinned: (ids: string[], pinned: boolean) => void
  /** Saves a new order for boards, given as ids from first to last. */
  reorderBoards: (ids: string[]) => void
  /** Saves a new order for items, given as ids from first to last. */
  reorderItems: (ids: string[]) => void
  getBlob: (id: string) => Promise<Blob | undefined>
  importAll: (snapshot: Snapshot, blobs: Map<string, Blob>) => Promise<void>
}

const Ctx = createContext<Store | null>(null)

const revokeTemp = (d: Draft): void => {
  if (d.src?.startsWith('blob:')) URL.revokeObjectURL(d.src)
  d.extras?.forEach(revokeTemp)
}

interface ProviderProps {
  children: ReactNode
  repository?: Repository
  /** Re-read data when the app comes back into view, for data that other devices also change. */
  refreshOnFocus?: boolean
}

const SAMPLE_BOARDS = new Set(['b-work', 'b-study', 'b-travel', 'b-ideas', 'b-home', 'b-old'])
const SAMPLE_ITEM = /^seed-\d+$/

export function KeepwaiProvider({ children, repository, refreshOnFocus }: ProviderProps) {
  const repo = useMemo(() => repository ?? new IndexedDbRepository(), [repository])
  const [snap, setSnap] = useState<Snapshot>({ version: 1, boards: [], items: [] })
  const [ready, setReady] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const snapRef = useRef(snap)
  snapRef.current = snap
  /** Counts local edits, so a refresh that started before one never overwrites it. */
  const edits = useRef(0)

  const notify = useCallback((t: Omit<Toast, 'id'>) => setToast({ ...t, id: Date.now() }), [])
  const dismissToast = useCallback(() => setToast(null), [])

  /** Measures only the user's own data: the cards and boards plus the files attached to them, not the app's cached files. */
  const refreshStorage = useCallback(() => {
    // Runs after the state change that triggered it has been applied.
    setTimeout(async () => {
      const { boards, items } = snapRef.current
      let used = new Blob([JSON.stringify(boards), JSON.stringify(items)]).size
      const ids = snapshotBlobIds({ boards, items })
      for (const id of ids) used += (await repo.getBlob(id).catch(() => undefined))?.size ?? 0
      const quota = (await navigator.storage?.estimate?.().catch(() => undefined))?.quota ?? 0
      setStorage({ used, quota })
    }, 0)
  }, [repo])

  // Re-measure shortly after any change to boards or cards.
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(refreshStorage, 400)
    return () => clearTimeout(t)
  }, [snap, ready, refreshStorage])

  useEffect(() => {
    setBlobSource((id) => repo.getBlob(id))
    let alive = true
    repo
      .load()
      .then(async (loaded) => {
        if (!alive) return
        let data: Snapshot = loaded ?? { version: 1, boards: [inboxBoard()], items: [] }
        if (!loaded) await repo.replaceAll(data)
        // Sample data from early versions is removed, here and in the account.
        const sampleBoards = data.boards.filter((b) => SAMPLE_BOARDS.has(b.id))
        const sampleItems = data.items.filter((i) => SAMPLE_ITEM.test(i.id))
        if (sampleBoards.length || sampleItems.length) {
          for (const b of sampleBoards) await repo.removeBoard(b.id)
          await repo.removeItems(sampleItems.map((i) => i.id))
          const gone = new Set(sampleItems.map((i) => i.id))
          data = {
            ...data,
            boards: data.boards.filter((b) => !SAMPLE_BOARDS.has(b.id)),
            items: data.items.filter((i) => !gone.has(i.id) && !SAMPLE_BOARDS.has(i.boardId)),
          }
        }
        // The Inbox used to be saved with an English title.
        const inboxAt = data.boards.findIndex((b) => b.id === INBOX_ID && (b.title === 'Inbox' || b.title === 'กล่องรับ'))
        if (inboxAt >= 0) {
          const renamed = { ...data.boards[inboxAt], title: inboxBoard().title }
          await repo.saveBoard(renamed)
          data = { ...data, boards: data.boards.map((b, i) => (i === inboxAt ? renamed : b)) }
        }
        // Data saved before the Inbox existed gets one now.
        if (!data.boards.some((b) => b.id === INBOX_ID)) {
          const inbox = inboxBoard()
          await repo.saveBoard(inbox)
          data = { ...data, boards: [...data.boards, inbox] }
        }
        // Blobs whose items were deleted (and are past undo) are dropped here.
        await repo.pruneBlobs(snapshotBlobIds(data))
        if (!alive) return
        setSnap(data)
        setReady(true)
        refreshStorage()
        // Ask the browser not to evict this data when space runs low.
        navigator.storage?.persist?.().catch(() => {})
      })
      .catch(() => {
        if (alive) {
          setReady(true)
          notify({ message: 'เปิดที่เก็บข้อมูลของเบราว์เซอร์ไม่ได้' })
        }
      })
    return () => {
      alive = false
    }
  }, [repo, notify, refreshStorage])

  /** Applies a change locally, persists it, and rolls back if the write fails. */
  const commit = useCallback(
    (next: Snapshot, persist: () => Promise<void>) => {
      const prev = snapRef.current
      edits.current++
      snapRef.current = next
      setSnap(next)
      persist()
        .then(refreshStorage)
        .catch((err) => {
          snapRef.current = prev
          setSnap(prev)
          notify({
            message: err instanceof StorageFullError ? 'พื้นที่เต็ม ลองลบรูปหรือไฟล์ใหญ่ออกก่อน' : 'บันทึกไม่สำเร็จ',
          })
        })
    },
    [notify, refreshStorage],
  )

  useEffect(() => {
    if (!refreshOnFocus || !ready) return
    let busy = false
    const refresh = async () => {
      if (busy || document.visibilityState !== 'visible') return
      busy = true
      const before = edits.current
      try {
        const data = await repo.load()
        if (data && edits.current === before) {
          snapRef.current = data
          setSnap(data)
        }
      } finally {
        busy = false
      }
    }
    const id = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [refreshOnFocus, ready, repo])

  const touch = (s: Snapshot, boardId: string): { snap: Snapshot; board?: Board } => {
    const board = s.boards.find((b) => b.id === boardId)
    if (!board) return { snap: s }
    const updated = { ...board, updatedAt: Date.now() }
    return { snap: { ...s, boards: s.boards.map((b) => (b.id === boardId ? updated : b)) }, board: updated }
  }

  const createBoard = useCallback<Store['createBoard']>(
    (title, hue, description) => {
      const now = Date.now()
      const s = snapRef.current
      // New boards go first when the user sorts by hand.
      const first = Math.min(0, ...s.boards.map((b) => b.order ?? 0))
      const board: Board = { id: uid(), title, description, hue, status: 'active', createdAt: now, updatedAt: now, order: first - 1 }
      commit({ ...s, boards: [...s.boards, board] }, () => repo.saveBoard(board))
      return board
    },
    [commit, repo],
  )

  const updateBoard = useCallback<Store['updateBoard']>(
    (id, patch) => {
      const s = snapRef.current
      const board = s.boards.find((b) => b.id === id)
      if (!board) return
      const next = { ...board, ...patch, updatedAt: Date.now() }
      commit({ ...s, boards: s.boards.map((b) => (b.id === id ? next : b)) }, () => repo.saveBoard(next))
    },
    [commit, repo],
  )

  const setBoardCover = useCallback<Store['setBoardCover']>(
    async (id, file) => {
      if (!file) return updateBoard(id, { cover: undefined })
      const blob = await shrinkImage(file, 1200, 0.78)
      const blobId = uid()
      primeMedia(blobId, blob)
      await repo.putBlob(blobId, blob)
      updateBoard(id, { cover: storedRef(blobId) })
    },
    [repo, updateBoard],
  )

  const setBoardStatus = useCallback<Store['setBoardStatus']>(
    (id, status) => {
      const s = snapRef.current
      const board = s.boards.find((b) => b.id === id)
      if (!board) return
      const next = { ...board, status, updatedAt: Date.now() }
      commit({ ...s, boards: s.boards.map((b) => (b.id === id ? next : b)) }, () => repo.saveBoard(next))
      const undo = () => {
        const cur = snapRef.current
        commit({ ...cur, boards: cur.boards.map((b) => (b.id === id ? board : b)) }, () => repo.saveBoard(board))
      }
      if (status === 'trashed') notify({ message: `ย้าย “${board.title}” ไปถังขยะแล้ว`, actionLabel: 'เลิกทำ', onAction: undo })
      if (status === 'archived') notify({ message: `เก็บ “${board.title}” เข้าคลังแล้ว`, actionLabel: 'เลิกทำ', onAction: undo })
      if (status === 'active' && board.status !== 'active') notify({ message: `กู้คืน “${board.title}” แล้ว` })
    },
    [commit, notify, repo],
  )

  const deleteBoardForever = useCallback<Store['deleteBoardForever']>(
    (id) => {
      const s = snapRef.current
      const items = s.items.filter((it) => it.boardId !== id)
      const boards = s.boards.filter((b) => b.id !== id)
      commit({ ...s, boards, items }, async () => {
        await repo.removeBoard(id)
        await repo.pruneBlobs(snapshotBlobIds({ boards, items }))
      })
    },
    [commit, repo],
  )

  const emptyTrash = useCallback(() => {
    const s = snapRef.current
    const ids = s.boards.filter((b) => b.status === 'trashed').map((b) => b.id)
    if (!ids.length) return
    const drop = new Set(ids)
    const items = s.items.filter((it) => !drop.has(it.boardId))
    const boards = s.boards.filter((b) => !drop.has(b.id))
    commit({ ...s, boards, items }, async () => {
      for (const id of ids) await repo.removeBoard(id)
      await repo.pruneBlobs(snapshotBlobIds({ boards, items }))
    })
  }, [commit, repo])

  const addDrafts = useCallback<Store['addDrafts']>(
    (boardId, drafts) => {
      if (!drafts.length) return []
      const built = drafts.map((d, i) => toItem(d, boardId, i))
      const created = built.map((b) => b.item)
      const blobs = built.flatMap((b) => b.blobs)
      for (const [id, blob] of blobs) primeMedia(id, blob)
      drafts.forEach(revokeTemp)
      const touched = touch(snapRef.current, boardId)
      commit({ ...touched.snap, items: [...touched.snap.items, ...created] }, async () => {
        for (const [id, blob] of blobs) await repo.putBlob(id, blob)
        await repo.saveItems(created)
        if (touched.board) await repo.saveBoard(touched.board)
      })
      return created
    },
    [commit, repo],
  )

  const updateItem = useCallback<Store['updateItem']>(
    (id, patch) => {
      const s = snapRef.current
      const it = s.items.find((x) => x.id === id)
      if (!it) return
      const next = { ...it, ...patch }
      commit({ ...s, items: s.items.map((x) => (x.id === id ? next : x)) }, () => repo.saveItems([next]))
    },
    [commit, repo],
  )

  const attachFiles = useCallback<Store['attachFiles']>(
    async (id, files) => {
      if (!files.length) return
      const drafts = await Promise.all(files.map(draftFromFile))
      const built = drafts.map(toAttachment)
      drafts.forEach(revokeTemp)
      const blobs = built.flatMap((b) => b.blobs)
      for (const [bid, blob] of blobs) primeMedia(bid, blob)
      const s = snapRef.current
      const it = s.items.find((x) => x.id === id)
      if (!it) return
      const next = withParts(it, linksOf(it), [...mediaOf(it), ...built.map((b) => b.attachment)])
      commit({ ...s, items: s.items.map((x) => (x.id === id ? next : x)) }, async () => {
        for (const [bid, blob] of blobs) await repo.putBlob(bid, blob)
        await repo.saveItems([next])
      })
    },
    [commit, repo],
  )

  /** Puts earlier versions of these items back (or re-adds them), for undo. */
  const restoreItems = useCallback(
    (before: Item[]) => {
      const cur = snapRef.current
      const byId = new Map(before.map((it) => [it.id, it]))
      const kept = cur.items.filter((x) => !byId.has(x.id))
      commit({ ...cur, items: [...kept, ...before] }, () => repo.saveItems(before))
    },
    [commit, repo],
  )

  const moveItems = useCallback<Store['moveItems']>(
    (ids, boardId) => {
      const s = snapRef.current
      const pick = new Set(ids)
      const before = s.items.filter((x) => pick.has(x.id) && x.boardId !== boardId)
      if (!before.length) return
      const moved = new Map(before.map((it) => [it.id, { ...it, boardId, order: undefined }]))
      const touched = touch({ ...s, items: s.items.map((x) => moved.get(x.id) ?? x) }, boardId)
      commit(touched.snap, async () => {
        await repo.saveItems([...moved.values()])
        if (touched.board) await repo.saveBoard(touched.board)
      })
      const target = s.boards.find((b) => b.id === boardId)
      notify({
        message: before.length > 1 ? `ย้าย ${before.length} รายการไป “${target?.title}” แล้ว` : `ย้ายไป “${target?.title}” แล้ว`,
        actionLabel: 'เลิกทำ',
        onAction: () => restoreItems(before),
      })
    },
    [commit, notify, repo, restoreItems],
  )

  const moveItem = useCallback<Store['moveItem']>((id, boardId) => moveItems([id], boardId), [moveItems])

  const setPinned = useCallback<Store['setPinned']>(
    (ids, pinned) => {
      const s = snapRef.current
      const pick = new Set(ids)
      const changed: Item[] = []
      const items = s.items.map((x) => {
        if (!pick.has(x.id) || !!x.pinned === pinned) return x
        const next = { ...x, pinned: pinned || undefined }
        changed.push(next)
        return next
      })
      if (changed.length) commit({ ...s, items }, () => repo.saveItems(changed))
    },
    [commit, repo],
  )

  const toggleTask = useCallback<Store['toggleTask']>(
    (id) => {
      const s = snapRef.current
      const it = s.items.find((x) => x.id === id)
      if (!it) return
      updateItem(id, { done: !it.done })
      if (it.done) return
      const rest = s.items.filter((x) => x.boardId === it.boardId && x.kind === 'task' && x.id !== id)
      if (rest.every((x) => x.done)) celebrate(s.boards.find((b) => b.id === it.boardId)?.title ?? '')
    },
    [updateItem],
  )

  const removeItems = useCallback<Store['removeItems']>(
    (ids) => {
      const s = snapRef.current
      const drop = new Set(ids)
      const gone = s.items.filter((x) => drop.has(x.id))
      if (!gone.length) return
      // Blobs stay until the next load, so undo can bring items back whole.
      commit({ ...s, items: s.items.filter((x) => !drop.has(x.id)) }, () => repo.removeItems(gone.map((x) => x.id)))
      notify({
        message: gone.length > 1 ? `ลบ ${gone.length} รายการแล้ว` : `ลบ “${gone[0].title}” แล้ว`,
        actionLabel: 'เลิกทำ',
        onAction: () => restoreItems(gone),
      })
    },
    [commit, notify, repo, restoreItems],
  )

  const removeItem = useCallback<Store['removeItem']>((id) => removeItems([id]), [removeItems])

  const reorderBoards = useCallback<Store['reorderBoards']>(
    (ids) => {
      const s = snapRef.current
      const pos = new Map(ids.map((id, i) => [id, i]))
      const changed: Board[] = []
      const boards = s.boards.map((b) => {
        const i = pos.get(b.id)
        if (i === undefined || b.order === i) return b
        const next = { ...b, order: i }
        changed.push(next)
        return next
      })
      if (changed.length) commit({ ...s, boards }, () => repo.saveBoards(changed))
    },
    [commit, repo],
  )

  const reorderItems = useCallback<Store['reorderItems']>(
    (ids) => {
      const s = snapRef.current
      const pos = new Map(ids.map((id, i) => [id, i]))
      const changed: Item[] = []
      const items = s.items.map((it) => {
        const i = pos.get(it.id)
        if (i === undefined || it.order === i) return it
        const next = { ...it, order: i }
        changed.push(next)
        return next
      })
      if (changed.length) commit({ ...s, items }, () => repo.saveItems(changed))
    },
    [commit, repo],
  )

  const getBlob = useCallback((id: string) => repo.getBlob(id), [repo])

  const importAll = useCallback<Store['importAll']>(
    async (snapshot, blobs) => {
      await repo.replaceAll(snapshot, blobs)
      snapRef.current = snapshot
      setSnap(snapshot)
      refreshStorage()
    },
    [repo, refreshStorage],
  )

  const value: Store = {
    ready,
    boards: snap.boards,
    items: snap.items,
    storage,
    toast,
    dismissToast,
    notify,
    createBoard,
    updateBoard,
    setBoardCover,
    setBoardStatus,
    deleteBoardForever,
    emptyTrash,
    addDrafts,
    toggleTask,
    updateItem,
    attachFiles,
    moveItem,
    moveItems,
    removeItem,
    removeItems,
    setPinned,
    reorderBoards,
    reorderItems,
    getBlob,
    importAll,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useKeepwai() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useKeepwai must be used inside KeepwaiProvider')
  return ctx
}
