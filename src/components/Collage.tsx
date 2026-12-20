import { useState } from 'react'
import { Play } from 'lucide-react'
import type { Board, Item } from '../types'
import { useMediaUrl } from '../lib/media'

function Tile({ item, hue, className = '' }: { item: Item; hue: number; className?: string }) {
  const [failed, setFailed] = useState(false)
  const src = useMediaUrl(item.src)
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: `hsl(${hue} 70% var(--pastel-1))` }}>
      {src && !failed && (
        <img
          src={src}
          alt={item.title}
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.03]"
        />
      )}
      {item.kind === 'video' && (
        <span className="absolute bottom-2 left-2 flex size-7 items-center justify-center rounded-full bg-surface/85 text-ink shadow backdrop-blur">
          <Play className="size-3.5 translate-x-px fill-current" />
        </span>
      )}
    </div>
  )
}

function Cover({ board }: { board: Board }) {
  const [failed, setFailed] = useState(false)
  const src = useMediaUrl(board.cover)
  return (
    <div className="relative aspect-[16/10] overflow-hidden" style={{ background: `hsl(${board.hue} 70% var(--pastel-1))` }}>
      {src && !failed && (
        <img
          src={src}
          alt=""
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.03]"
        />
      )}
    </div>
  )
}

export function Collage({ board, visuals }: { board: Board; visuals: Item[] }) {
  if (board.cover) return <Cover board={board} />
  const v = visuals.slice(0, 3)

  if (v.length === 0) {
    // Thai leading vowels (เ แ โ ใ ไ) look odd alone, so show the consonant they sit before.
    const initial = [...board.title.trim()].find((c) => !/[เแโใไ]/.test(c)) ?? 'K'
    return (
      <div
        className="relative flex h-20 items-end overflow-hidden px-4 pb-2 sm:h-32 sm:px-5 sm:pb-3"
        style={{ background: `linear-gradient(135deg, hsl(${board.hue} 75% var(--pastel-1)), hsl(${board.hue + 25} 70% var(--pastel-2)))` }}
      >
        <span
          className="select-none text-[56px] font-semibold sm:text-[88px] leading-none tracking-[-0.04em]"
          style={{ color: `hsl(${board.hue} 55% var(--pastel-icon))` }}
          aria-hidden
        >
          {initial}
        </span>
      </div>
    )
  }

  if (v.length === 1) return <Tile item={v[0]} hue={board.hue} className="aspect-[16/10]" />

  if (v.length === 2)
    return (
      <div className="grid aspect-[16/9] grid-cols-2 gap-[3px]">
        <Tile item={v[0]} hue={board.hue} />
        <Tile item={v[1]} hue={board.hue} />
      </div>
    )

  return (
    <div className="grid aspect-[16/10] grid-cols-3 grid-rows-2 gap-[3px] sm:aspect-[4/3]">
      <Tile item={v[0]} hue={board.hue} className="col-span-2 row-span-2" />
      <Tile item={v[1]} hue={board.hue} />
      <Tile item={v[2]} hue={board.hue} />
    </div>
  )
}
