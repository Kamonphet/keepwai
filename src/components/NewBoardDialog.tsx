import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'

export const BOARD_HUES = [262, 222, 196, 160, 300, 340, 28]

interface Props {
  open: boolean
  onClose: () => void
  onCreate: (title: string, hue: number, description?: string) => void
}

export function NewBoardDialog({ open, onClose, onCreate }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [hue, setHue] = useState(BOARD_HUES[0])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      setTitle('')
      setDescription('')
      setHue(BOARD_HUES[Math.floor(Math.random() * BOARD_HUES.length)])
      d.showModal()
      requestAnimationFrame(() => titleInput.current?.focus())
    }
    if (!open && d.open) d.close()
  }, [open])

  const submit = () => {
    const t = title.trim()
    if (!t) return
    onCreate(t, hue, description.trim() || undefined)
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[18px] bg-transparent p-0 backdrop:bg-night/25 backdrop:backdrop-blur-[3px]"
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="glass animate-pop rounded-[18px] p-5 shadow-float"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold text-ink">บอร์ดใหม่</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-mute hover:bg-surface hover:text-ink" aria-label="ปิด">
            <X className="size-5" />
          </button>
        </div>

        <div
          className="mt-4 flex h-20 items-end rounded-[12px] px-4 pb-2 transition-colors duration-300"
          style={{ background: `linear-gradient(135deg, hsl(${hue} 75% var(--pastel-1)), hsl(${hue + 25} 70% var(--pastel-2)))` }}
        >
          <span className="truncate text-[15px] font-semibold" style={{ color: `hsl(${hue} 45% var(--pastel-text))` }}>
            {title.trim() || 'ชื่อบอร์ด'}
          </span>
        </div>

        <label className="mt-4 block">
          <span className="text-[13px] font-medium text-ink-2">ชื่อ</span>
          <input
            ref={titleInput}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
            className="mt-1 h-11 w-full rounded-[10px] border border-line bg-surface px-3 text-[14.5px] outline-none focus:border-accent/40 focus:shadow-[0_0_0_4px_var(--day-ring)]"
          />
        </label>
        <label className="mt-3 block">
          <span className="text-[13px] font-medium text-ink-2">คำอธิบาย</span>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={90}
            className="mt-1 h-11 w-full rounded-[10px] border border-line bg-surface px-3 text-[14.5px] outline-none focus:border-accent/40 focus:shadow-[0_0_0_4px_var(--day-ring)]"
          />
        </label>

        <fieldset className="mt-4">
          <legend className="text-[13px] font-medium text-ink-2">สี</legend>
          <div className="mt-2 flex gap-2">
            {BOARD_HUES.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHue(h)}
                aria-label={`สี ${h}`}
                aria-pressed={hue === h}
                className="flex size-8 items-center justify-center rounded-full ring-offset-2 transition hover:scale-110"
                style={{ background: `hsl(${h} 70% 78%)`, boxShadow: hue === h ? `0 0 0 2px var(--color-surface), 0 0 0 4px hsl(${h} 60% 55%)` : undefined }}
              >
                {hue === h && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-[10px] px-4 text-[14px] font-medium text-ink-2 hover:bg-surface">
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="h-10 rounded-[10px] bg-accent px-5 text-[14px] font-semibold text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            สร้าง
          </button>
        </div>
      </form>
    </dialog>
  )
}
