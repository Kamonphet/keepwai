import { useId, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { useMediaUrl } from '../lib/media'

interface Props {
  title?: ReactNode
  count?: number
  icon?: LucideIcon
  /** Image ref (public path, web URL or `idb:`) shown in the stage instead of the day colour. */
  cover?: string
  /** Content placed over the stage, such as the mascot. */
  figure?: ReactNode
  /** Line above the title, e.g. a back button. */
  above?: ReactNode
  /** Replaces the plain title, e.g. editable fields. */
  heading?: ReactNode
  /** Controls in the top-right corner. */
  corner?: ReactNode
  /** Controls under the title. */
  children?: ReactNode
}

/** Page header in the same visual language as the home hero: a card with a day-coloured stage on the right. */
export function PageHeader({ title, count, icon: Icon, cover, figure, above, heading, corner, children }: Props) {
  const clip = useId().replace(/:/g, '')
  const src = useMediaUrl(cover)
  const [failed, setFailed] = useState(false)
  const showCover = !!src && !failed

  return (
    <header className="animate-rise relative mb-6 overflow-hidden rounded-[22px] bg-[color-mix(in_srgb,var(--day-50)_70%,var(--color-surface))] ring-1 ring-edge">
      <svg aria-hidden width="0" height="0" className="absolute">
        <clipPath id={clip} clipPathUnits="objectBoundingBox">
          <path d="M0.34,0 C0.14,0.18 0.06,0.38 0.16,0.58 C0.25,0.76 0.1,0.9 0.18,1 L1,1 L1,0 Z" />
        </clipPath>
      </svg>

      {/* Stage */}
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 w-[28%] max-w-[340px] sm:w-[36%]"
        style={{
          clipPath: `url(#${clip})`,
          background: 'linear-gradient(160deg, color-mix(in srgb, var(--day-200) 85%, var(--color-surface)), color-mix(in srgb, var(--day-300) 90%, var(--day-500)))',
        }}
      >
        {showCover ? (
          <img src={src} alt="" onError={() => setFailed(true)} className="size-full object-cover" />
        ) : (
          Icon &&
          !figure && (
            <span className="absolute inset-y-0 left-[22%] right-0 flex items-center justify-center">
              <Icon className="size-12 text-white drop-shadow-[0_6px_14px_color-mix(in_srgb,var(--day-deep)_35%,transparent)] sm:size-16" strokeWidth={1.6} />
            </span>
          )
        )}
      </div>
      {figure && <div aria-hidden className="pointer-events-none absolute bottom-0 right-0 w-[28%] max-w-[340px] sm:w-[36%]">{figure}</div>}

      <div className="relative flex min-h-[132px] flex-col justify-center px-5 py-5 pr-[30%] sm:px-7 sm:py-6 sm:pr-[min(40%,370px)]">
        {above}
        {heading ?? (
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.03em] text-ink sm:text-[34px]">
            {title}
            {count !== undefined && <span className="tabular ml-2.5 align-middle text-[15px] font-medium tracking-normal text-mute">{count}</span>}
          </h1>
        )}
        {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
      {corner && <div className="absolute right-3 top-3 z-10 rounded-full bg-surface/85 shadow-sm ring-1 ring-edge backdrop-blur">{corner}</div>}
    </header>
  )
}
