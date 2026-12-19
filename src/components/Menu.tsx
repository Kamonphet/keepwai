import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal, type LucideIcon } from 'lucide-react'

export interface MenuAction {
  label: string
  icon: LucideIcon
  onSelect: () => void
  danger?: boolean
}

export function Menu({ actions, label = 'ตัวเลือก' }: { actions: MenuAction[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={label}
        aria-expanded={open}
        className="rounded-lg p-1.5 text-mute transition hover:bg-tint-50 hover:text-ink"
      >
        <MoreHorizontal className="size-[18px]" />
      </button>
      {open && (
        <div
          role="menu"
          className="glass animate-pop absolute right-0 top-9 z-30 min-w-[188px] origin-top-right rounded-[12px] p-1.5 shadow-float"
        >
          {actions.map((a) => (
            <button
              key={a.label}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                a.onSelect()
              }}
              className={`flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[13.5px] font-medium transition ${
                a.danger ? 'text-rose-600 hover:bg-rose-50' : 'text-ink-2 hover:bg-tint-50 hover:text-ink'
              }`}
            >
              <a.icon className="size-4" />
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
