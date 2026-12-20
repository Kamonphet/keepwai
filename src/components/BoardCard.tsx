import { Archive, ArchiveRestore, RotateCcw, Trash2, XCircle } from 'lucide-react'
import type { Board, Item, ItemKind } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import { KIND_META } from '../lib/kinds'
import { timeAgo } from '../lib/format'
import { Collage } from './Collage'
import type { ReactNode } from 'react'
import { AddTaskInline, CheckRow, ProgressBar, sortTasks } from './Checklist'
import { Menu, type MenuAction } from './Menu'
import { useCoverPicker } from './CoverPicker'

const VISIBLE_TASKS = 4

interface Props {
  board: Board
  items: Item[]
  onOpen: () => void
  index?: number
  /** Drag handle, shown when boards are sorted by hand. */
  handle?: ReactNode
}

export function BoardCard({ board, items, onOpen, index = 0, handle }: Props) {
  const { toggleTask, updateItem, setBoardStatus, deleteBoardForever, addDrafts } = useKeepwai()
  const coverPicker = useCoverPicker(board)

  const visuals = items.filter((i) => (i.kind === 'image' || i.kind === 'video') && i.src).sort((a, b) => b.createdAt - a.createdAt)
  const tasks = sortTasks(items.filter((i) => i.kind === 'task'))
  const done = tasks.filter((t) => t.done).length
  const shown = tasks.slice(0, VISIBLE_TASKS)

  const kindCounts = (['image', 'video', 'link', 'file', 'note'] as ItemKind[])
    .map((k) => [k, items.filter((i) => i.kind === k).length] as const)
    .filter(([, n]) => n > 0)

  const actions: MenuAction[] =
    board.status === 'active'
      ? [
          ...coverPicker.actions,
          { label: 'เก็บเข้าคลัง', icon: Archive, onSelect: () => setBoardStatus(board.id, 'archived') },
          { label: 'ย้ายไปถังขยะ', icon: Trash2, onSelect: () => setBoardStatus(board.id, 'trashed'), danger: true },
        ]
      : board.status === 'archived'
        ? [
            { label: 'นำกลับมาใช้', icon: ArchiveRestore, onSelect: () => setBoardStatus(board.id, 'active') },
            { label: 'ย้ายไปถังขยะ', icon: Trash2, onSelect: () => setBoardStatus(board.id, 'trashed'), danger: true },
          ]
        : [
            { label: 'กู้คืน', icon: RotateCcw, onSelect: () => setBoardStatus(board.id, 'active') },
            { label: 'ลบถาวร', icon: XCircle, onSelect: () => deleteBoardForever(board.id), danger: true },
          ]

  return (
    <article
      className="group/card animate-rise overflow-hidden rounded-card bg-surface shadow-card ring-1 ring-line/80 transition-shadow duration-300 hover:shadow-lift"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <button onClick={onOpen} className="block w-full text-left" aria-label={`เปิดบอร์ด ${board.title}`} tabIndex={-1}>
        <Collage board={board} visuals={visuals} />
      </button>

      <div className="px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4 sm:pt-3.5">
        {coverPicker.input}
        <div className="flex items-start gap-2">
          <button onClick={onOpen} className="min-w-0 flex-1 text-left">
            <h3 className="truncate text-[14px] font-semibold sm:text-[16px] leading-snug tracking-[-0.01em] text-ink hover:text-accent-deep">
              {board.title}
            </h3>
            {board.description && <p className="mt-0.5 line-clamp-1 hidden text-[13px] text-mute sm:block">{board.description}</p>}
          </button>
          {handle}
          {!board.system && <Menu actions={actions} label={`ตัวเลือกของ ${board.title}`} />}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-mute sm:mt-3">
          <span className="tabular font-medium text-ink-2">{items.length} ไอเทม</span>
          {kindCounts.map(([k, n]) => {
            const M = KIND_META[k]
            return (
              <span key={k} className="tabular inline-flex items-center gap-1" title={M.label}>
                <M.icon className="size-3.5" style={{ color: M.fg }} />
                {n}
              </span>
            )
          })}
          <span className="ml-auto hidden sm:inline">{timeAgo(board.updatedAt)}</span>
        </div>

        {tasks.length > 0 && (
          <div className="mt-2.5 sm:mt-3.5">
            <ProgressBar done={done} total={tasks.length} />
          </div>
        )}

        {board.status === 'active' && (
          <ul className="-mx-1.5 mt-2.5 hidden space-y-px sm:block">
            {shown.map((t) => (
              <CheckRow key={t.id} task={t} onToggle={() => toggleTask(t.id)} onDue={(due) => updateItem(t.id, { due })} />
            ))}
            {tasks.length > VISIBLE_TASKS && (
              <li>
                <button onClick={onOpen} className="px-1.5 py-1 text-[12.5px] font-medium text-accent-fg hover:underline">
                  อีก {tasks.length - VISIBLE_TASKS} งาน
                </button>
              </li>
            )}
            <li>
              <AddTaskInline onAdd={(title) => addDrafts(board.id, [{ kind: 'task', title, done: false }])} />
            </li>
          </ul>
        )}
      </div>
    </article>
  )
}
