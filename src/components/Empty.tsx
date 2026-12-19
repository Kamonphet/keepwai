import type { ReactNode } from 'react'
import { Mascot } from './Mascot'

/** `icon` is still accepted by callers; every empty state now shows the mascot. */
export function Empty({ title, children }: { title: string; icon?: unknown; children?: ReactNode }) {
  return (
    <div className="animate-rise flex flex-col items-center justify-center rounded-card border border-dashed border-line px-6 py-16 text-center">
      <Mascot pose="empty" size={132} className="animate-bob" />
      <p className="mt-2 text-[15px] font-medium text-ink-2">{title}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}
