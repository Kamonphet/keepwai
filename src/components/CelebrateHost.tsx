import { useEffect, useState } from 'react'
import { endCelebration, useCelebration, type Celebration } from '../lib/celebrate'
import { Mascot } from './Mascot'

const LIFE = 2600

export function CelebrateHost() {
  const live = useCelebration()
  // Kept after it ends for the length of the exit animation.
  const [shown, setShown] = useState<Celebration | null>(null)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (live) {
      setShown(live)
      setLeaving(false)
      const t = setTimeout(() => endCelebration(live.id), LIFE)
      return () => clearTimeout(t)
    }
    setLeaving(true)
    const t = setTimeout(() => setShown(null), 260)
    return () => clearTimeout(t)
  }, [live])

  if (!shown) return null
  return (
    <div
      role="status"
      key={shown.id}
      data-leaving={leaving || undefined}
      className="celebrate pointer-events-none fixed bottom-24 right-5 z-[60] flex items-end gap-1 sm:bottom-8 sm:right-8"
    >
      <p className="celebrate-bubble mb-16 max-w-[220px] rounded-[16px] rounded-br-[4px] bg-surface px-4 py-3 text-[14px] font-semibold leading-snug text-ink shadow-lift ring-1 ring-edge">
        งานใน “{shown.boardTitle}” ครบแล้ว
      </p>
      <Mascot pose="done" size={150} className="celebrate-mascot size-[120px] drop-shadow-[0_14px_20px_color-mix(in_srgb,var(--day-deep)_30%,transparent)] sm:size-[150px]" />
    </div>
  )
}
