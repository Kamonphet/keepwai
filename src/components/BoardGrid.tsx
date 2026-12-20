import type { ReactNode } from 'react'
import { GripVertical } from 'lucide-react'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Board, Item } from '../types'
import { BoardCard } from './BoardCard'
import { useDragSensors } from './Checklist'

interface Props {
  boards: Board[]
  itemsByBoard: Map<string, Item[]>
  onOpen: (id: string) => void
  /** A tile placed before the boards, such as the Add New Card composer. */
  lead?: ReactNode
  /** When set, boards can be dragged and the new order is reported here. */
  onReorder?: (ids: string[]) => void
}

function SortableBoard({ board, items, index, onOpen }: { board: Board; items: Item[]; index: number; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: board.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`break-inside-avoid ${isDragging ? 'relative z-20 opacity-90 [&>article]:shadow-float' : ''}`}
    >
      <BoardCard
        board={board}
        items={items}
        index={index}
        onOpen={onOpen}
        handle={
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`ย้ายลำดับ ${board.title}`}
            className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-mute hover:bg-tint-50 hover:text-ink active:cursor-grabbing"
          >
            <GripVertical className="size-4" />
          </button>
        }
      />
    </div>
  )
}

export function BoardGrid({ boards, itemsByBoard, onOpen, lead, onReorder }: Props) {
  const sensors = useDragSensors()

  if (!onReorder)
    return (
      <div className="board-grid">
        {lead && <div className="col-span-2 sm:col-span-1">{lead}</div>}
        {boards.map((b, i) => (
          <BoardCard key={b.id} board={b} items={itemsByBoard.get(b.id) ?? []} index={i} onOpen={() => onOpen(b.id)} />
        ))}
      </div>
    )

  const ids = boards.map((b) => b.id)
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className="board-grid">
          {lead && <div className="col-span-2 sm:col-span-1">{lead}</div>}
          {boards.map((b, i) => (
            <SortableBoard key={b.id} board={b} items={itemsByBoard.get(b.id) ?? []} index={i} onOpen={() => onOpen(b.id)} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
