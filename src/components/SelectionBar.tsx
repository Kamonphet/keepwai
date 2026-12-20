import { ChevronDown, Pin, Trash2, X } from 'lucide-react'
import type { Board } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'

interface Props {
  ids: string[]
  boards: Board[]
  onDone: () => void
}

/** Bottom bar for acting on several selected items at once. */
export function SelectionBar({ ids, boards, onDone }: Props) {
  const { items, moveItems, setPinned, removeItems } = useKeepwai()
  const chosen = items.filter((it) => ids.includes(it.id))
  const allPinned = chosen.length > 0 && chosen.every((it) => it.pinned)
  const none = ids.length === 0

  const act = (fn: () => void) => {
    fn()
    onDone()
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 lg:bottom-4 flex justify-center px-3 lg:pl-[264px]">
      <div
        role="toolbar"
        aria-label="จัดการรายการที่เลือก"
        className="animate-pop pointer-events-auto flex w-full max-w-[560px] items-center gap-1.5 rounded-[16px] bg-night/95 ring-1 ring-white/10 p-2 pl-4 text-white shadow-float backdrop-blur-md"
      >
        <span className="tabular mr-auto text-[13.5px] font-medium">เลือก {ids.length}</span>

        <label className="relative">
          <span className="sr-only">ย้ายไปบอร์ด</span>
          <select
            value=""
            disabled={none}
            onChange={(e) => e.target.value && act(() => moveItems(ids, e.target.value))}
            className="h-9 max-w-[150px] cursor-pointer appearance-none truncate rounded-[10px] bg-white/10 pl-3 pr-8 text-[13px] font-medium text-white outline-none hover:bg-white/15 disabled:opacity-40 [&>option]:text-ink"
          >
            <option value="">ย้ายไป…</option>
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 size-4 text-white/70" />
        </label>

        <button
          disabled={none}
          onClick={() => act(() => setPinned(ids, !allPinned))}
          className="flex size-9 items-center justify-center rounded-[10px] hover:bg-white/10 disabled:opacity-40"
          aria-label={allPinned ? 'เลิกปักหมุด' : 'ปักหมุด'}
        >
          <Pin className={`size-[18px] ${allPinned ? 'fill-current' : ''}`} />
        </button>
        <button
          disabled={none}
          onClick={() => act(() => removeItems(ids))}
          className="flex size-9 items-center justify-center rounded-[10px] text-rose-300 hover:bg-white/10 disabled:opacity-40"
          aria-label="ลบ"
        >
          <Trash2 className="size-[18px]" />
        </button>
        <button onClick={onDone} className="flex size-9 items-center justify-center rounded-[10px] hover:bg-white/10" aria-label="ยกเลิกการเลือก">
          <X className="size-5" />
        </button>
      </div>
    </div>
  )
}
