import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X, type LucideIcon } from 'lucide-react'
import { useKeepwai, type Toast } from '../store/KeepwaiProvider'

type Tone = 'ok' | 'error' | 'info'

const TONE: Record<Tone, { icon: LucideIcon; ring: string; text: string; bar: string }> = {
  ok: { icon: CheckCircle2, ring: 'bg-emerald-500/20', text: 'text-emerald-300', bar: 'bg-emerald-400' },
  error: { icon: AlertCircle, ring: 'bg-rose-500/25', text: 'text-rose-300', bar: 'bg-rose-400' },
  info: { icon: Info, ring: 'bg-white/10', text: 'text-[var(--day-bright)]', bar: 'bg-[var(--day-bright)]' },
}

/** Messages are plain Thai sentences, so the tone is read from the wording. */
const toneOf = (message: string): Tone =>
  /ไม่สำเร็จ|ไม่ได้|ไม่พบ|ไม่อนุญาต|เต็ม/.test(message) ? 'error' : /แล้ว/.test(message) ? 'ok' : 'info'

export function ToastHost() {
  const { toast, dismissToast } = useKeepwai()
  // Kept after dismissal for the length of the exit animation.
  const [shown, setShown] = useState<Toast | null>(null)
  const [leaving, setLeaving] = useState(false)
  const life = toast?.onAction ? 6000 : 3600

  useEffect(() => {
    if (toast) {
      setShown(toast)
      setLeaving(false)
      const t = setTimeout(dismissToast, life)
      return () => clearTimeout(t)
    }
    setLeaving(true)
    const t = setTimeout(() => setShown(null), 220)
    return () => clearTimeout(t)
  }, [toast, dismissToast, life])

  if (!shown) return null
  const tone = TONE[toneOf(shown.message)]
  const Icon = tone.icon

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 lg:bottom-5 flex justify-center px-4" role="status" aria-live="polite">
      <div
        key={shown.id}
        data-leaving={leaving || undefined}
        className="toast pointer-events-auto relative flex max-w-[min(520px,100%)] items-center gap-3 overflow-hidden rounded-[16px] bg-night/92 py-2.5 pl-2.5 pr-2 text-[13.5px] text-white shadow-float ring-1 ring-white/10 backdrop-blur-md"
      >
        <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tone.ring} ${tone.text}`}>
          <Icon className="size-[18px]" strokeWidth={2} />
        </span>
        <span className="min-w-0 truncate">{shown.message}</span>
        {shown.onAction && (
          <button
            onClick={() => {
              shown.onAction?.()
              dismissToast()
            }}
            className="shrink-0 rounded-lg px-2.5 py-1 font-semibold text-[var(--day-bright)] transition hover:bg-white/10 active:scale-95"
          >
            {shown.actionLabel}
          </button>
        )}
        <button onClick={dismissToast} className="shrink-0 rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label="ปิด">
          <X className="size-4" />
        </button>
        {toast && <span className={`toast-bar absolute inset-x-0 bottom-0 h-0.5 origin-left ${tone.bar}`} style={{ animationDuration: `${life}ms` }} />}
      </div>
    </div>
  )
}
