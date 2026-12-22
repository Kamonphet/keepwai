import { useCallback, useEffect, useMemo, useState } from 'react'
import { Archive, CheckSquare, FolderKanban, Hash, Inbox, Plus, Search, SearchX, Trash2 } from 'lucide-react'
import type { Board, Item, ItemKind, View } from './types'
import { useKeepwai } from './store/KeepwaiProvider'
import { FILTER_ORDER, KIND_META } from './lib/kinds'
import { hasKind } from './lib/parts'
import { Paged } from './components/Pager'
import { dateKey, daysUntil, fold } from './lib/format'
import { INBOX_ID, byPinThenNew, normTag, tagCounts, tagsOf } from './lib/tags'
import { SelectionBar } from './components/SelectionBar'
import { useDueReminders } from './lib/reminders'
import { useOcrQueue } from './lib/ocr'
import { useLinkPreviews } from './lib/linkPreview'
import { useAccount } from './sync/account'
import { supabase } from './sync/client'
import { disablePush, enablePush } from './lib/push'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { BottomNav } from './components/BottomNav'
import { AddSheet } from './components/AddSheet'
import { Hero } from './components/Hero'
import { BoardGrid } from './components/BoardGrid'
import { ItemViewer } from './components/ItemViewer'
import { ShareSheet } from './components/ShareSheet'
import { AddCard } from './components/AddCard'
import { ItemCard } from './components/ItemCard'
import { BoardDetail } from './components/BoardDetail'
import { NewBoardDialog } from './components/NewBoardDialog'
import { flushSync } from 'react-dom'
import { ToastHost } from './components/ToastHost'
import { CelebrateHost } from './components/CelebrateHost'
import { confirmDialog } from './lib/confirm'
import { Empty } from './components/Empty'
import { PageHeader } from './components/PageHeader'
import { Docs } from './components/Docs'

type SortMode = 'recent' | 'name' | 'manual'
const SORT_KEY = 'keepwai:sort'
const SORT_LABEL: Record<SortMode, string> = { recent: 'ล่าสุด', name: 'ชื่อ', manual: 'กำหนดเอง' }

function parseHash(): View {
  const [, a, b] = location.hash.replace(/^#\/?/, '/').split('/')
  if (a === 'boards') return { name: 'boards' }
  if (a === 'archive') return { name: 'archive' }
  if (a === 'trash') return { name: 'trash' }
  if (a === 'share') return { name: 'share' }
  if (a === 'docs') return { name: 'docs' }
  if (a === 'inbox' || (a === 'board' && b === INBOX_ID)) return { name: 'inbox' }
  if (a === 'tag' && b) return { name: 'tag', tag: normTag(decodeURIComponent(b)) }
  if (a === 'board' && b) return { name: 'board', boardId: decodeURIComponent(b) }
  if (a === 'filter' && b && (FILTER_ORDER as string[]).includes(b)) return { name: 'filter', kind: b as ItemKind | 'all' }
  return { name: 'home' }
}

function toHash(v: View): string {
  switch (v.name) {
    case 'home':
      return '#/'
    case 'board':
      return `#/board/${encodeURIComponent(v.boardId)}`
    case 'filter':
      return `#/filter/${v.kind}`
    case 'tag':
      return `#/tag/${encodeURIComponent(v.tag)}`
    default:
      return `#/${v.name}`
  }
}

function SectionTitle({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.03em] text-ink">
        {title}
        {count !== undefined && <span className="tabular ml-2 align-middle text-[14px] font-medium tracking-normal text-mute">{count}</span>}
      </h2>
      {children}
    </div>
  )
}

/** Changes page with a cross-fade where the browser supports it. */
function swapPage(change: () => void) {
  const d = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> }
  }
  if (!d.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return change()
  // The browser runs the callback on its next frame; if frames are not being drawn, change the page anyway.
  let done = false
  const apply = () => {
    if (done) return
    done = true
    flushSync(change)
  }
  const t = d.startViewTransition(apply)
  setTimeout(apply, 500)
  // A transition skipped because the tab was hidden rejects these; the page change itself still happened.
  t.ready.catch(() => {})
  t.finished.catch(() => {})
  t.updateCallbackDone.catch(() => {})
}

export default function App() {
  const store = useKeepwai()
  const { boards, items, ready } = store
  const [view, setView] = useState<View>(parseHash)
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [newBoardOpen, setNewBoardOpen] = useState(false)
  const [sort, setSortState] = useState<SortMode>(() => {
    const saved = localStorage.getItem(SORT_KEY)
    return saved === 'name' || saved === 'manual' ? saved : 'recent'
  })
  const setSort = (s: SortMode) => {
    setSortState(s)
    localStorage.setItem(SORT_KEY, s)
  }
  const [viewer, setViewer] = useState<{ ids: string[]; index: number } | null>(null)
  const openItem = (ids: string[], index: number) => setViewer({ ids, index })
  const closeViewer = useCallback(() => setViewer(null), [])
  // Replace the #/share entry so Back does not reopen the share sheet.
  const shareDone = useCallback((boardId?: string) => {
    location.replace(boardId ? `#/board/${encodeURIComponent(boardId)}` : '#/')
  }, [])

  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const stopSelecting = useCallback(() => {
    setSelecting(false)
    setSelected(new Set())
  }, [])
  const toggleSelected = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  useEffect(() => {
    const onHash = () =>
      swapPage(() => {
        setView(parseHash())
        stopSelecting()
      })
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [stopSelecting])

  useEffect(() => {
    if (!selecting) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stopSelecting()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selecting, stopSelecting])

  const navigate = (v: View) => {
    setQuery('')
    if (location.hash !== toHash(v)) location.hash = toHash(v)
    else swapPage(() => setView(v))
    window.scrollTo({ top: 0 })
  }

  const inbox = useMemo(() => boards.find((b) => b.id === INBOX_ID), [boards])
  const active = useMemo(() => boards.filter((b) => b.status === 'active' && !b.system), [boards])
  /** Where things can be saved or moved: the Inbox first, then the user's boards. */
  const targets = useMemo(() => (inbox ? [inbox, ...active] : active), [inbox, active])
  const archived = useMemo(() => boards.filter((b) => b.status === 'archived'), [boards])
  const trashed = useMemo(() => boards.filter((b) => b.status === 'trashed'), [boards])
  const boardById = useMemo(() => new Map(boards.map((b) => [b.id, b])), [boards])

  const itemsByBoard = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const it of items) m.set(it.boardId, [...(m.get(it.boardId) ?? []), it])
    return m
  }, [items])

  const liveItems = useMemo(() => items.filter((it) => boardById.get(it.boardId)?.status === 'active'), [items, boardById])

  const kindCounts = useMemo(() => {
    const c = Object.fromEntries(FILTER_ORDER.map((k) => [k, 0])) as Record<ItemKind | 'all', number>
    for (const it of liveItems) for (const k of FILTER_ORDER) if (hasKind(it, k)) c[k]++
    return c
  }, [liveItems])

  const tasks = liveItems.filter((i) => i.kind === 'task')
  const reminders = useDueReminders(liveItems, ready)
  useOcrQueue(items, ready, store.getBlob, store.updateItem)
  const account = useAccount()
  useLinkPreviews(items, ready && !!account.repository, store.updateItem)
  // With an account, the reminder switch also sets up the morning push for when the app is closed.
  useEffect(() => {
    const repo = account.repository
    if (!supabase || !repo) return
    ;(reminders.on ? enablePush(supabase, repo.userId) : disablePush(supabase, repo.userId)).catch(() => {})
  }, [reminders.on, account.repository])
  const dueSoon = useMemo(
    () =>
      liveItems
        .filter((t) => t.kind === 'task' && !t.done && t.due && daysUntil(t.due) <= 7)
        .sort((a, b) => a.due!.localeCompare(b.due!))
        .slice(0, 3)
        .map((task) => ({ task, boardTitle: boardById.get(task.boardId)?.title ?? '' })),
    [liveItems, boardById],
  )
  const recent = useMemo(() => [...liveItems].filter((i) => i.kind !== 'task').sort((a, b) => b.createdAt - a.createdAt), [liveItems])
  const inboxItems = useMemo(() => (itemsByBoard.get(INBOX_ID) ?? []).slice().sort(byPinThenNew), [itemsByBoard])
  const tags = useMemo(() => tagCounts(liveItems), [liveItems])

  // Three things saved over a month ago, picked by today's date so the set holds all day.
  const today = dateKey()
  const resurface = useMemo(() => {
    const old = liveItems.filter((i) => i.kind !== 'task' && Date.now() - i.createdAt > 30 * 86_400_000)
    let seed = [...today].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
    const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32)
    return old
      .map((it) => [rand(), it] as const)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 3)
      .map(([, it]) => it)
  }, [liveItems, today])

  const q = fold(query.trim())
  const results = useMemo(() => {
    if (!q) return null
    const visible = items.filter((it) => boardById.get(it.boardId)?.status !== 'trashed')
    // "#tag" searches tags; anything else searches text, including text read from images.
    if (q.startsWith('#') && q.length > 1) {
      const want = normTag(q.slice(1))
      return { boards: [], items: visible.filter((it) => tagsOf(it).some((t) => t.startsWith(want))).sort(byPinThenNew) }
    }
    const hit = (s?: string) => !!s && fold(s).includes(q)
    const matchBoards = boards.filter((b) => b.status !== 'trashed' && !b.system && (hit(b.title) || hit(b.description)))
    const matchItems = visible
      .filter(
        (it) =>
          hit(it.title) ||
          hit(it.body) ||
          hit(it.url) ||
          hit(it.fileName) ||
          hit(it.ocrText) ||
          !!it.links?.some(hit) ||
          !!it.attachments?.some((a) => hit(a.name)),
      )
      .sort(byPinThenNew)
    return { boards: matchBoards, items: matchItems }
  }, [q, boards, items, boardById])

  const sortBoards = (list: Board[]) =>
    [...list].sort((a, b) => {
      if (sort === 'name') return a.title.localeCompare(b.title, 'th')
      if (sort === 'manual') return (a.order ?? Infinity) - (b.order ?? Infinity) || b.updatedAt - a.updatedAt
      return b.updatedAt - a.updatedAt
    })

  const boardGrid = (list: Board[], lead?: React.ReactNode, sortable = false) => (
    <BoardGrid
      boards={list}
      itemsByBoard={itemsByBoard}
      onOpen={(id) => navigate({ name: 'board', boardId: id })}
      lead={lead}
      onReorder={sortable && sort === 'manual' ? store.reorderBoards : undefined}
    />
  )

  /** Unsorted saves show up as the first board, only while there is something in it. */
  const withInbox = (list: Board[]) => (inbox && inboxItems.length ? [inbox, ...list] : list)

  const openTag = (tag: string) => navigate({ name: 'tag', tag })

  const pageKey = `${JSON.stringify(view)}|${q}`
  const itemGrid = (list: Item[], opts: { withBoard?: boolean; lead?: React.ReactNode; moveTargets?: Board[] } = {}) => (
    <Paged
      list={list}
      resetKey={pageKey}
      lead={opts.lead}
      render={(it, i) => (
        <ItemCard
          key={it.id}
          item={it}
          index={i % 12}
          boardTitle={opts.withBoard !== false ? boardById.get(it.boardId)?.title : undefined}
          onOpen={() => openItem(list.map((x) => x.id), i)}
          onTag={openTag}
          selecting={selecting}
          selected={selected.has(it.id)}
          onSelect={() => toggleSelected(it.id)}
          moveTargets={opts.moveTargets}
        />
      )}
    />
  )

  const selectButton = (
    <button
      onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
      aria-pressed={selecting}
      className={`flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[13px] font-medium ring-1 transition ${
        selecting ? 'bg-ink text-surface ring-ink' : 'text-ink-2 ring-line hover:bg-surface'
      }`}
    >
      <CheckSquare className="size-4" />
      เลือก
    </button>
  )

  const sortSwitch = (
    <div className="flex rounded-[10px] bg-tint-50 p-0.5 text-[12.5px] font-medium ring-1 ring-line" role="radiogroup" aria-label="เรียง">
      {(['recent', 'name', 'manual'] as const).map((s) => (
        <button
          key={s}
          role="radio"
          aria-checked={sort === s}
          onClick={() => setSort(s)}
          className={`rounded-[8px] px-3 py-1.5 transition ${sort === s ? 'bg-surface text-ink shadow-card' : 'text-mute hover:text-ink'}`}
        >
          {SORT_LABEL[s]}
        </button>
      ))}
    </div>
  )

  const openNew = () => setNewBoardOpen(true)
  const newButton = (
    <button
      onClick={openNew}
      className="flex items-center gap-1.5 rounded-[10px] bg-accent px-3.5 py-2 text-[13.5px] font-semibold text-on-accent hover:bg-accent-hover"
    >
      <Plus className="size-4" strokeWidth={2.4} />
      บอร์ดใหม่
    </button>
  )

  let content: React.ReactNode
  if (!ready) {
    content = <div className="h-64" />
  } else if (results) {
    const total = results.boards.length + results.items.length
    content = (
      <>
        <PageHeader title={`“${query.trim()}”`} count={total} icon={Search} />
        {total === 0 && <Empty title="ไม่พบรายการที่ตรงกัน" icon={SearchX} />}
        {results.boards.length > 0 && <div className="mb-2">{boardGrid(results.boards)}</div>}
        {results.items.length > 0 && itemGrid(results.items)}
      </>
    )
  } else if (view.name === 'board') {
    const board = boardById.get(view.boardId)
    content = board ? (
      <BoardDetail
        board={board}
        items={itemsByBoard.get(board.id) ?? []}
        onBack={() => (history.length > 1 ? history.back() : navigate({ name: 'home' }))}
        onOpenItem={openItem}
        onTag={openTag}
        selection={{ selecting, selected, toggle: toggleSelected, button: selectButton }}
      />
    ) : (
      <Empty title="ไม่พบบอร์ดนี้" icon={FolderKanban}>
        {newButton}
      </Empty>
    )
  } else if (view.name === 'filter') {
    const M = KIND_META[view.kind]
    const list = liveItems.filter((it) => hasKind(it, view.kind)).sort(byPinThenNew)
    content = (
      <>
        <PageHeader title={M.label} count={list.length} icon={M.icon}>
          {list.length > 0 && selectButton}
        </PageHeader>
        {list.length ? itemGrid(list) : <Empty title="ยังไม่มีรายการประเภทนี้" icon={M.icon} />}
      </>
    )
  } else if (view.name === 'inbox') {
    content = (
      <>
        <PageHeader title={inbox?.title ?? 'ยังไม่จัด'} count={inboxItems.length} icon={Inbox}>
          {inboxItems.length > 0 && selectButton}
        </PageHeader>
        {itemGrid(inboxItems, {
          withBoard: false,
          moveTargets: active,
          lead: inbox && !selecting && <AddCard boards={[inbox]} boardId={INBOX_ID} onCreateBoard={openNew} />,
        })}
      </>
    )
  } else if (view.name === 'tag') {
    const list = liveItems.filter((it) => tagsOf(it).includes(view.tag)).sort(byPinThenNew)
    content = (
      <>
        <PageHeader title={`#${view.tag}`} count={list.length} icon={Hash}>
          {list.length > 0 && selectButton}
        </PageHeader>
        {list.length ? itemGrid(list) : <Empty title="ไม่มีรายการที่ติดแท็กนี้" icon={Hash} />}
      </>
    )
  } else if (view.name === 'docs') {
    content = <Docs />
  } else if (view.name === 'boards') {
    content = (
      <>
        <PageHeader title="บอร์ดของฉัน" count={active.length} icon={FolderKanban}>
          {active.length > 1 && sortSwitch}
        </PageHeader>
        {active.length || inboxItems.length ? boardGrid(withInbox(sortBoards(active)), undefined, true) : <Empty title="ยังไม่มีบอร์ด" icon={FolderKanban}>{newButton}</Empty>}
      </>
    )
  } else if (view.name === 'archive') {
    content = (
      <>
        <PageHeader title="คลังเก็บ" count={archived.length} icon={Archive} />
        {archived.length ? boardGrid(sortBoards(archived)) : <Empty title="คลังว่างอยู่" icon={Archive} />}
      </>
    )
  } else if (view.name === 'trash') {
    content = (
      <>
        <PageHeader title="ถังขยะ" count={trashed.length} icon={Trash2}>
          {trashed.length > 0 && (
            <button
              onClick={async () => {
                const ok = await confirmDialog({
                  title: `ลบ ${trashed.length} บอร์ดในถังขยะถาวร`,
                  body: 'กู้คืนไม่ได้',
                  confirmLabel: 'ลบถาวร',
                  danger: true,
                })
                if (ok) store.emptyTrash()
              }}
              className="rounded-[10px] px-3 py-2 text-[13px] font-semibold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50"
            >
              ล้างถังขยะ
            </button>
          )}
        </PageHeader>
        {trashed.length ? boardGrid(sortBoards(trashed)) : <Empty title="ถังขยะว่าง" icon={Trash2} />}
      </>
    )
  } else {
    content = (
      <>
        <Hero
          boardCount={active.length}
          storage={store.storage}
          tasksDone={tasks.filter((t) => t.done).length}
          tasksTotal={tasks.length}
          recent={recent}
          due={dueSoon}
          resurface={resurface}
          onToggleTask={store.toggleTask}
          onOpenBoard={(id) => navigate({ name: 'board', boardId: id })}
          onOpenItem={(i) => openItem(resurface.map((x) => x.id), i)}
        />
        <div className="mt-9">
          <SectionTitle title="บอร์ด" count={active.length}>
            {sortSwitch}
          </SectionTitle>
          {boardGrid(withInbox(sortBoards(active)), <AddCard boards={targets} onCreateBoard={openNew} />, true)}
        </div>
      </>
    )
  }

  return (
    <div className="flex min-h-dvh">
      <Sidebar
        view={view}
        onNavigate={navigate}
        onNewBoard={openNew}
        kindCounts={kindCounts}
        tags={tags}
        boardCount={active.length}
        archivedCount={archived.length}
        trashedCount={trashed.length}
        open={menuOpen}
        reminders={reminders}
        onClose={() => setMenuOpen(false)}
      />
      <div className="min-w-0 flex-1">
        <TopBar query={query} onQuery={setQuery} />
        <main className="mx-auto max-w-[1680px] px-4 pb-32 pt-6 lg:pb-24 sm:px-6 lg:px-8 lg:pt-8">{content}</main>
      </div>
      <BottomNav view={view} onNavigate={navigate} onAdd={() => setAddOpen(true)} onMenu={() => setMenuOpen(true)} />
      <AddSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        boards={targets}
        initialBoardId={view.name === 'board' ? view.boardId : view.name === 'inbox' ? INBOX_ID : undefined}
        onCreateBoard={openNew}
      />
      <NewBoardDialog
        open={newBoardOpen}
        onClose={() => setNewBoardOpen(false)}
        onCreate={(title, hue, description) => {
          const b = store.createBoard(title, hue, description)
          setNewBoardOpen(false)
          navigate({ name: 'board', boardId: b.id })
        }}
      />
      <ItemViewer
        ids={viewer?.ids ?? null}
        index={viewer?.index ?? 0}
        onIndex={(index) => setViewer((v) => (v ? { ...v, index } : v))}
        onClose={closeViewer}
      />
      {ready && view.name === 'share' && <ShareSheet boards={targets} onDone={shareDone} onCreateBoard={openNew} />}
      {selecting && <SelectionBar ids={[...selected]} boards={targets} onDone={stopSelecting} />}
      <ToastHost />
      <CelebrateHost />
    </div>
  )
}
