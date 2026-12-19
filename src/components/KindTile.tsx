import type { CSSProperties } from 'react'
import type { ItemKind } from '../types'
import { KIND_META } from '../lib/kinds'

/** Bright colours and a shape of their own per kind, for the sidebar filters. */
const TILE: Record<ItemKind | 'all', { from: string; to: string; shape: CSSProperties; size: [number, number] }> = {
  all: { from: '', to: '', shape: {}, size: [24, 24] },
  image: { from: '#c4b5fd', to: '#7c3aed', shape: { borderRadius: 8 }, size: [24, 24] },
  video: { from: '#f9a8d4', to: '#db2777', shape: { borderRadius: 999 }, size: [25, 25] },
  file: {
    from: '#fcd34d',
    to: '#d97706',
    shape: { borderRadius: 5, clipPath: 'polygon(0 0, 68% 0, 100% 30%, 100% 100%, 0 100%)' },
    size: [21, 26],
  },
  link: { from: '#7dd3fc', to: '#0284c7', shape: { borderRadius: 999 }, size: [28, 19] },
  note: {
    from: '#fde68a',
    to: '#f59e0b',
    shape: { borderRadius: 4, clipPath: 'polygon(0 0, 100% 0, 100% 72%, 72% 100%, 0 100%)' },
    size: [24, 24],
  },
  task: { from: '#6ee7b7', to: '#059669', shape: { borderRadius: 7, transform: 'rotate(-6deg)' }, size: [23, 23] },
}

const ALL = ['#8b5cf6', '#ec4899', '#f59e0b', '#0ea5e9']

export function KindTile({ kind, active }: { kind: ItemKind | 'all'; active?: boolean }) {
  const t = TILE[kind]
  const Icon = KIND_META[kind].icon
  return (
    <span
      aria-hidden
      className={`flex size-7 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-110 ${active ? 'scale-110' : ''}`}
    >
      {kind === 'all' ? (
        <span className="grid size-[22px] grid-cols-2 gap-[3px]">
          {ALL.map((c, i) => (
            <span key={c} className="rounded-[4px] shadow-[inset_0_1px_0_rgb(255_255_255/0.45)]" style={{ background: c, borderRadius: i === 3 ? 999 : 4 }} />
          ))}
        </span>
      ) : (
        <span
          className="flex items-center justify-center shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_3px_8px_-3px_rgb(30_27_46/0.35)]"
          style={{ ...t.shape, width: t.size[0], height: t.size[1], background: `linear-gradient(150deg, ${t.from}, ${t.to})` }}
        >
          <Icon className="size-[13px] text-white" strokeWidth={2.6} />
        </span>
      )}
    </span>
  )
}
