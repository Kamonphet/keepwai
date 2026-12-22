import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const PHONE = '(max-width: 639.98px)'

function usePhone() {
  const [phone, setPhone] = useState(() => matchMedia(PHONE).matches)
  useEffect(() => {
    const mq = matchMedia(PHONE)
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return phone
}

/** Page numbers to show: the first, the last, and the ones around the current page, with gaps between. */
function pageList(page: number, pages: number): (number | 'gap')[] {
  const want = new Set([0, pages - 1, page - 1, page, page + 1].filter((p) => p >= 0 && p < pages))
  const sorted = [...want].sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : 'gap')
    out.push(p)
  })
  return out
}

const arrow =
  'flex h-9 items-center gap-1 rounded-[10px] px-3 text-[13px] font-medium text-ink-2 ring-1 ring-line transition hover:text-accent-fg hover:ring-accent/40 disabled:pointer-events-none disabled:opacity-35'

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages < 2) return null
  return (
    <nav className="mt-6 flex items-center justify-center gap-1.5" aria-label="หน้า">
      <button onClick={() => onPage(page - 1)} disabled={page === 0} className={arrow} aria-label="ย้อนกลับ">
        <ChevronLeft className="size-4" />
        <span className="max-sm:hidden">ย้อนกลับ</span>
      </button>

      <span className="tabular px-2 text-[13px] text-ink-2 sm:hidden" aria-current="page">
        {page + 1} / {pages}
      </span>
      <ol className="flex items-center gap-1 max-sm:hidden">
        {pageList(page, pages).map((p, i) =>
          p === 'gap' ? (
            <li key={`g${i}`} className="w-6 text-center text-[13px] text-mute" aria-hidden>
              …
            </li>
          ) : (
            <li key={p}>
              <button
                onClick={() => onPage(p)}
                aria-current={p === page ? 'page' : undefined}
                aria-label={`หน้า ${p + 1}`}
                className={`tabular flex size-9 items-center justify-center rounded-[10px] text-[13px] font-semibold transition ${
                  p === page ? 'bg-accent text-on-accent shadow-card' : 'text-ink-2 hover:bg-tint-50 hover:text-accent-fg'
                }`}
              >
                {p + 1}
              </button>
            </li>
          ),
        )}
      </ol>

      <button onClick={() => onPage(page + 1)} disabled={page === pages - 1} className={arrow} aria-label="ต่อไป">
        <span className="max-sm:hidden">ต่อไป</span>
        <ChevronRight className="size-4" />
      </button>
    </nav>
  )
}

interface PagedProps<T> {
  list: T[]
  /** Going back to page 1 whenever this changes (another board, tab, filter or search). */
  resetKey: string
  /** Shown before the cards on the first page only, e.g. the add card. */
  lead?: ReactNode
  /** Renders one card; `index` counts across all pages. */
  render: (item: T, index: number) => ReactNode
  className?: string
}

/** A card grid split into pages of 12 (8 on phones) with a pager under it. */
export function Paged<T>({ list, resetKey, lead, render, className = 'masonry' }: PagedProps<T>) {
  const size = usePhone() ? 8 : 12
  const [state, setState] = useState({ key: resetKey, page: 0 })
  const top = useRef<HTMLDivElement>(null)
  const pages = Math.max(1, Math.ceil(list.length / size))
  const page = Math.min(state.key === resetKey ? state.page : 0, pages - 1)
  const start = page * size

  const go = (p: number) => {
    setState({ key: resetKey, page: p })
    top.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  return (
    <>
      <div ref={top} className={`scroll-mt-24 ${className}`}>
        {page === 0 && lead}
        {list.slice(start, start + size).map((it, i) => render(it, start + i))}
      </div>
      <Pager page={page} pages={pages} onPage={go} />
    </>
  )
}
