import type { ReactNode } from 'react'
import { Mascot } from './Mascot'

/** `icon` is still accepted by callers; every empty state now shows the mascot. */
export function Empty({ title, children }: { title: string; icon?: unknown; children?: ReactNode }) {
  return (
    <div className="animate-rise flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="relative flex size-[200px] items-end justify-center">
        <span
          aria-hidden
          className="absolute inset-x-3 bottom-2 top-8 rounded-full"
          style={{ background: 'radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--day-200) 80%, var(--color-surface)) 0%, color-mix(in srgb, var(--day-100) 60%, transparent) 62%, transparent 72%)' }}
        />
        <Mascot pose="empty" size={170} className="animate-bob relative drop-shadow-[0_14px_18px_color-mix(in_srgb,var(--day-deep)_22%,transparent)]" />
      </div>
      <p className="mt-3 text-[19px] font-semibold tracking-[-0.02em] text-ink">{title}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}
