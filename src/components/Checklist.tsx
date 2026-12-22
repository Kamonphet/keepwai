import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CalendarPlus, Check, GripVertical, Plus } from 'lucide-react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Item } from '../types'
import { daysUntil, dueLabel } from '../lib/format'

/** Open tasks first, then by the user's order, then oldest first. */
export function sortTasks(tasks: Item[]): Item[] {
  return [...tasks].sort(
    (a, b) => Number(!!a.done) - Number(!!b.done) || (a.order ?? Infinity) - (b.order ?? Infinity) || a.createdAt - b.createdAt,
  )
}

function DueButton({ task, onDue }: { task: Item; onDue: (due: string | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const late = !!task.due && !task.done && daysUntil(task.due) < 0
  const soon = !!task.due && !task.done && !late && daysUntil(task.due) <= 1

  return (
    <span className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          const el = input.current
          if (!el) return
          try {
            el.showPicker()
          } catch {
            el.focus()
          }
        }}
        aria-label={task.due ? `กำหนดส่ง ${dueLabel(task.due)}` : 'ตั้งวันกำหนดส่ง'}
        className={
          task.due
            ? `tabular mt-[2px] rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold ${
                late ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-300' : soon ? 'bg-amber-50 text-amber-700' : 'bg-tint-50 text-ink-2'
              } ${task.done ? 'opacity-50' : ''}`
            : 'mt-[1px] rounded-md p-1 text-mute opacity-0 transition hover:bg-tint-50 hover:text-accent-fg focus-visible:opacity-100 group-hover/task:opacity-100 max-sm:opacity-60'
        }
      >
        {task.due ? dueLabel(task.due) : <CalendarPlus className="size-3.5" />}
      </button>
      <input
        ref={input}
        type="date"
        value={task.due ?? ''}
        onChange={(e) => onDue(e.target.value || undefined)}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-0 size-px opacity-0"
      />
    </span>
  )
}

interface RowProps {
  task: Item
  onToggle: () => void
  onDue?: (due: string | undefined) => void
  handle?: ReactNode
  rowRef?: (el: HTMLLIElement | null) => void
  style?: CSSProperties
  className?: string
}

export function CheckRow({ task, onToggle, onDue, handle, rowRef, style, className = '' }: RowProps) {
  return (
    <li ref={rowRef} style={style} className={`group/task flex items-start gap-0.5 ${className}`}>
      {handle}
      <label className="group/row flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-1 hover:bg-tint-50">
        <input type="checkbox" checked={!!task.done} onChange={onToggle} className="peer sr-only" />
        <span
          className={`mt-[3px] flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border-[1.5px] transition-all duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50 ${
            task.done ? 'spring border-accent bg-accent text-on-accent' : 'border-ink/20 bg-surface group-hover/row:border-accent/60'
          }`}
        >
          <Check className={`size-3 transition-transform duration-200 ${task.done ? 'scale-100' : 'scale-0'}`} strokeWidth={3.2} />
        </span>
        <span
          className={`min-w-0 flex-1 text-[13.5px] leading-[1.55] [overflow-wrap:anywhere] transition-colors ${task.done ? 'text-mute line-through decoration-mute/50' : 'text-ink'}`}
        >
          {task.title}
        </span>
      </label>
      {onDue && <DueButton task={task} onDue={onDue} />}
    </li>
  )
}

function SortableRow(props: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: props.task.id })
  return (
    <CheckRow
        {...props}
        rowRef={setNodeRef}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        className={isDragging ? 'relative z-10 rounded-lg bg-surface shadow-lift' : ''}
        handle={
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`ย้ายลำดับ ${props.task.title}`}
            className="mt-[3px] flex h-[22px] w-4 shrink-0 cursor-grab touch-none items-center justify-center rounded text-mute/70 opacity-0 transition hover:text-ink focus-visible:opacity-100 active:cursor-grabbing group-hover/task:opacity-100 max-sm:opacity-60"
          >
            <GripVertical className="size-3.5" />
          </button>
        }
      />
  )
}

export function useDragSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
}

interface ListProps {
  tasks: Item[]
  onToggle: (id: string) => void
  onDue: (id: string, due: string | undefined) => void
  onReorder: (ids: string[]) => void
}

/** A checklist whose rows can be dragged into a new order. */
export function SortableChecklist({ tasks, onToggle, onDue, onReorder }: ListProps) {
  const sensors = useDragSensors()
  const ids = tasks.map((t) => t.id)

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {tasks.map((t) => (
          <SortableRow key={t.id} task={t} onToggle={() => onToggle(t.id)} onDue={(d) => onDue(t.id, d)} />
        ))}
      </SortableContext>
    </DndContext>
  )
}

export function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-tint"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="tabular text-[12px] font-medium text-ink-2">
        {done}/{total}
      </span>
    </div>
  )
}

export function AddTaskInline({ onAdd }: { onAdd: (title: string) => void }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-[13px] font-medium text-mute hover:bg-tint-50 hover:text-accent-fg"
      >
        <Plus className="size-4" />
        เพิ่มงาน
      </button>
    )

  const submit = () => {
    const t = value.trim()
    if (t) onAdd(t)
    setValue('')
  }

  return (
    <input
      autoFocus
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') submit()
        if (e.key === 'Escape') setOpen(false)
      }}
      onBlur={() => {
        submit()
        setOpen(false)
      }}
      placeholder="ชื่องาน"
      className="w-full rounded-lg border border-accent/30 bg-surface px-2.5 py-1.5 text-[13.5px] outline-none focus:shadow-[0_0_0_3px_var(--day-ring)]"
    />
  )
}
