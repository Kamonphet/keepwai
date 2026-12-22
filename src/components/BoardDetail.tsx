import { useState } from 'react'
import { Archive, ArchiveRestore, ArrowLeft, ChevronDown, ListChecks, RotateCcw, Trash2, XCircle } from 'lucide-react'
import { hasKind } from '../lib/parts'
import { Paged } from './Pager'
import type { Board, Item, ItemKind } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import { KIND_META } from '../lib/kinds'
import { AddCard } from './AddCard'
import { AddTaskInline, CheckRow, ProgressBar, SortableChecklist, sortTasks } from './Checklist'
import { ItemCard } from './ItemCard'
import { Menu, type MenuAction } from './Menu'
import { Empty } from './Empty'
import { PageHeader } from './PageHeader'
import { useCoverPicker } from './CoverPicker'
import { byPinThenNew } from '../lib/tags'

const TABS: (ItemKind | 'all')[] = ['all', 'image', 'video', 'link', 'file', 'note']

interface Props {
  board: Board
  items: Item[]
  onBack: () => void
  onOpenItem: (ids: string[], index: number) => void
  onTag: (tag: string) => void
  selection: { selecting: boolean; selected: Set<string>; toggle: (id: string) => void; button: React.ReactNode }
}

export function BoardDetail({ board, items, onBack, onOpenItem, onTag, selection }: Props) {
  const { updateBoard, updateItem, toggleTask, addDrafts, setBoardStatus, deleteBoardForever, reorderItems } = useKeepwai()
  const [tab, setTab] = useState<ItemKind | 'all'>('all')
  const coverPicker = useCoverPicker(board)

  const tasksKey = `keepwai:tasks-open:${board.id}`
  const [, rerender] = useState(0)
  const tasksOpen = localStorage.getItem(tasksKey) === '1'
  const toggleTasks = () => {
    localStorage.setItem(tasksKey, tasksOpen ? '0' : '1')
    rerender((n) => n + 1)
  }
  const tasks = sortTasks(items.filter((i) => i.kind === 'task'))
  const done = tasks.filter((t) => t.done).length
  const others = items
    .filter((i) => i.kind !== 'task' && hasKind(i, tab))
    .sort(byPinThenNew)

  const actions: MenuAction[] =
    board.status === 'active'
      ? [
          ...coverPicker.actions,
          { label: 'เก็บเข้าคลัง', icon: Archive, onSelect: () => (setBoardStatus(board.id, 'archived'), onBack()) },
          { label: 'ย้ายไปถังขยะ', icon: Trash2, onSelect: () => (setBoardStatus(board.id, 'trashed'), onBack()), danger: true },
        ]
      : board.status === 'archived'
        ? [{ label: 'นำกลับมาใช้', icon: ArchiveRestore, onSelect: () => setBoardStatus(board.id, 'active') }]
        : [
            { label: 'กู้คืน', icon: RotateCcw, onSelect: () => setBoardStatus(board.id, 'active') },
            { label: 'ลบถาวร', icon: XCircle, onSelect: () => (deleteBoardForever(board.id), onBack()), danger: true },
          ]

  // The stage shows the chosen cover, else the board's first picture.
  const cover = board.cover ?? items.find((i) => (i.kind === 'image' || i.kind === 'video') && i.src)?.src ?? items.find((i) => i.preview?.image)?.preview?.image

  return (
    <div className="animate-rise">
      <PageHeader
        cover={cover}
        above={
          <button onClick={onBack} className="-ml-2 mb-1 flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-[13.5px] font-medium text-mute hover:bg-surface/70 hover:text-ink">
            <ArrowLeft className="size-4" />
            กลับ
          </button>
        }
        heading={
          <div className="min-w-0">
          <input
            key={board.id + board.title}
            defaultValue={board.title}
            onBlur={(e) => {
              const t = e.target.value.trim()
              if (t && t !== board.title) updateBoard(board.id, { title: t })
              else e.target.value = board.title
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label="ชื่อบอร์ด"
            className="w-full rounded-lg bg-transparent text-[24px] font-semibold leading-[1.3] tracking-[-0.025em] text-ink outline-none hover:bg-tint-50/60 focus:bg-surface focus:shadow-[0_0_0_3px_var(--day-ring)] sm:text-[32px]"
          />
          <input
            key={board.id + (board.description ?? '')}
            defaultValue={board.description}
            placeholder="เพิ่มคำอธิบาย"
            onBlur={(e) => {
              const d = e.target.value.trim()
              if (d !== (board.description ?? '')) updateBoard(board.id, { description: d || undefined })
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label="คำอธิบาย"
            className="mt-0.5 w-full rounded-lg bg-transparent text-[14.5px] text-mute outline-none placeholder:text-mute/60 hover:bg-tint-50/60 focus:bg-surface"
          />
          </div>
        }
        corner={
          <>
            {coverPicker.input}
            <Menu actions={actions} />
          </>
        }
      />

      <div>
        <div className="min-w-0">
          <section className="mb-4 overflow-hidden rounded-card bg-surface shadow-card ring-1 ring-line/80">
            <button
              onClick={toggleTasks}
              aria-expanded={tasksOpen}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-tint-50/60"
            >
              <ListChecks className="size-[18px] shrink-0 text-accent-fg" />
              <h2 className="shrink-0 text-[14.5px] font-semibold text-ink">รายการงาน</h2>
              {tasks.length > 0 ? (
                <div className="min-w-0 max-w-[360px] flex-1">
                  <ProgressBar done={done} total={tasks.length} />
                </div>
              ) : (
                <span className="flex-1 text-[13px] text-mute">{board.status === 'active' ? '+ เพิ่มงาน' : ''}</span>
              )}
              <span className="flex-1 max-sm:hidden" />
              <ChevronDown className={`size-4 shrink-0 text-mute transition-transform duration-200 ${tasksOpen ? 'rotate-180' : ''}`} />
            </button>
            {tasksOpen && (
              <ul className="space-y-px border-t border-line/70 px-2.5 pb-2.5 pt-2">
                {board.status === 'active' ? (
                  <SortableChecklist
                    tasks={tasks}
                    onToggle={toggleTask}
                    onDue={(id, due) => updateItem(id, { due })}
                    onReorder={reorderItems}
                  />
                ) : (
                  tasks.map((t) => <CheckRow key={t.id} task={t} onToggle={() => toggleTask(t.id)} />)
                )}
                {board.status === 'active' && (
                  <li>
                    <AddTaskInline onAdd={(title) => addDrafts(board.id, [{ kind: 'task', title, done: false }])} />
                  </li>
                )}
              </ul>
            )}
          </section>

          <div className="flex items-center gap-2">
          <div className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 pb-1" role="tablist">
            {TABS.map((k) => {
              const M = KIND_META[k]
              const n = k === 'all' ? items.filter((i) => i.kind !== 'task').length : items.filter((i) => hasKind(i, k)).length
              if (k !== 'all' && !n) return null
              const active = tab === k
              return (
                <button
                  key={k}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(k)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition ${
                    active ? 'bg-ink text-surface' : 'text-ink-2 hover:bg-tint-50'
                  }`}
                >
                  <M.icon className="size-3.5" />
                  {M.label}
                  <span className={`tabular text-[11.5px] ${active ? 'text-surface/70' : 'text-mute'}`}>{n}</span>
                </button>
              )
            })}
          </div>
          {others.length > 0 && <div className="shrink-0 pb-1">{selection.button}</div>}
          </div>

          <Paged
            list={others}
            resetKey={`${board.id}|${tab}`}
            className="masonry mt-4"
            lead={board.status === 'active' && !selection.selecting && <AddCard boards={[board]} boardId={board.id} onCreateBoard={() => {}} />}
            render={(it, i) => (
              <ItemCard
                key={it.id}
                item={it}
                index={i % 12}
                onOpen={() => onOpenItem(others.map((o) => o.id), i)}
                onTag={onTag}
                selecting={selection.selecting}
                selected={selection.selected.has(it.id)}
                onSelect={() => selection.toggle(it.id)}
              />
            )}
          />
          {!others.length && board.status !== 'active' && <Empty title="ยังไม่มีไอเทม" />}
        </div>

      </div>
    </div>
  )
}
