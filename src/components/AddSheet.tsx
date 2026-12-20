import { useEffect, useRef } from 'react'
import type { Board } from '../types'
import { AddCard } from './AddCard'

interface Props {
  open: boolean
  onClose: () => void
  boards: Board[]
  initialBoardId?: string
  onCreateBoard: () => void
}

/** “Add a card” as a sheet from the bottom, opened by the + on phones and tablets. */
export function AddSheet({ open, onClose, boards, initialBoardId, onCreateBoard }: Props) {
  const sheet = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; dy: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Keep the sheet above the on-screen keyboard, which shrinks only the visual viewport on iPhone.
  useEffect(() => {
    const vv = window.visualViewport
    if (!open || !vv) return
    const place = () => {
      if (sheet.current) sheet.current.style.bottom = `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`
    }
    place()
    vv.addEventListener('resize', place)
    vv.addEventListener('scroll', place)
    return () => {
      vv.removeEventListener('resize', place)
      vv.removeEventListener('scroll', place)
      if (sheet.current) sheet.current.style.bottom = ''
    }
  }, [open])

  const end = () => {
    const d = drag.current
    drag.current = null
    if (!d || !sheet.current) return
    sheet.current.style.transition = ''
    sheet.current.style.transform = ''
    if (d.dy > 90) onClose()
  }

  return (
    <div className="lg:hidden">
      <div
        onClick={onClose}
        className={`fixed inset-0 z-[45] bg-night/25 backdrop-blur-[2px] transition-opacity ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label="เพิ่มการ์ด"
        className={`fixed inset-x-0 bottom-0 z-50 rounded-t-[24px] bg-surface px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-2 shadow-float transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'translate-y-0' : 'pointer-events-none translate-y-full'
        }`}
      >
        <div
          className="-mx-3 -mt-2 flex justify-center pb-2 pt-2"
          onTouchStart={(e) => (drag.current = { y: e.touches[0].clientY, dy: 0 })}
          onTouchMove={(e) => {
            const d = drag.current
            if (!d || !sheet.current) return
            d.dy = Math.max(0, e.touches[0].clientY - d.y)
            sheet.current.style.transition = 'none'
            sheet.current.style.transform = `translateY(${d.dy}px)`
          }}
          onTouchEnd={end}
        >
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-line" />
        </div>
        {open && (
          <AddCard
            key={initialBoardId ?? 'default'}
            boards={boards}
            initialBoardId={initialBoardId}
            onCreateBoard={() => {
              onClose()
              onCreateBoard()
            }}
            onSaved={onClose}
            autoFocus
          />
        )}
      </div>
    </div>
  )
}
