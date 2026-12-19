import { Mascot } from './Mascot'

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-accent shadow-[0_6px_14px_-6px_var(--day-glow)]">
        <Mascot pose="face" size={30} />
      </span>
      <span className="text-[19px] font-semibold tracking-[-0.02em] text-ink">Keepwai</span>
    </div>
  )
}
