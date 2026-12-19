import { CheckSquare, FileText, Image, LayoutGrid, Link2, PlayCircle, StickyNote, type LucideIcon } from 'lucide-react'
import type { ItemKind } from '../types'

export interface KindMeta {
  label: string
  icon: LucideIcon
  /** Foreground and soft background for the kind's badge. */
  fg: string
  bg: string
}

const kind = (label: string, icon: LucideIcon, hex: string): KindMeta => ({
  label,
  icon,
  // Mixed through CSS variables so the badges also read on the dark theme.
  fg: `color-mix(in srgb, ${hex} var(--kind-fg), white)`,
  bg: `color-mix(in srgb, ${hex} var(--kind-bg), var(--color-surface))`,
})

export const KIND_META: Record<ItemKind | 'all', KindMeta> = {
  all: kind('ทั้งหมด', LayoutGrid, '#5b21b6'),
  image: kind('รูปภาพ', Image, '#7c3aed'),
  video: kind('วิดีโอ', PlayCircle, '#be185d'),
  file: kind('ไฟล์', FileText, '#b45309'),
  link: kind('ลิงก์', Link2, '#0369a1'),
  note: kind('โน้ต', StickyNote, '#4a4560'),
  task: kind('งาน', CheckSquare, '#047857'),
}

export const FILTER_ORDER: (ItemKind | 'all')[] = ['all', 'image', 'video', 'file', 'link', 'note', 'task']
