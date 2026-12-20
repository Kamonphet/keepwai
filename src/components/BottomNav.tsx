import { Menu, Plus, Search } from 'lucide-react'
import type { View } from '../types'
import { NavMascot } from './Mascot'

interface Props {
  view: View
  onNavigate: (v: View) => void
  onAdd: () => void
  onMenu: () => void
}

function Tab({ active, label, onClick, children, badge }: { active: boolean; label: string; onClick: () => void; children: React.ReactNode; badge?: number }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className="group relative flex flex-col items-center gap-0.5 rounded-[12px] py-1 transition-colors active:bg-tint-50"
    >
      {children}
      <span className={`text-[11px] leading-tight ${active ? 'font-semibold text-accent-fg' : 'font-medium text-mute'}`}>{label}</span>
      {!!badge && (
        <span className="tabular absolute left-1/2 top-0 ml-2 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10.5px] font-semibold leading-[18px] text-on-accent">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  )
}

/** Main menu on phones and tablets; the full sidebar opens from “เมนู”. */
export function BottomNav({ view, onNavigate, onAdd, onMenu }: Props) {
  const search = () => {
    const input = document.querySelector<HTMLInputElement>('header input[aria-label="ค้นหา"]')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    input?.focus()
  }

  const more = view.name === 'archive' || view.name === 'trash' || view.name === 'docs' || view.name === 'filter' || view.name === 'tag'

  return (
    <nav
      aria-label="เมนูหลัก"
      className="glass fixed inset-x-0 bottom-0 z-30 border-x-0 border-b-0 border-t-line/70 pb-[max(env(safe-area-inset-bottom),4px)] lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5">
        <Tab active={view.name === 'home'} label="หน้าแรก" onClick={() => onNavigate({ name: 'home' })}>
          <NavMascot name="home" active={view.name === 'home'} />
        </Tab>
        <Tab active={false} label="ค้นหา" onClick={search}>
          <span className="flex size-7 items-center justify-center">
            <Search className="size-[21px] text-ink-2" strokeWidth={1.9} />
          </span>
        </Tab>
        <div className="flex justify-center pb-1">
          <button
            onClick={onAdd}
            aria-label="เพิ่มการ์ด"
            className="-mt-6 flex size-[52px] items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_8px_20px_-6px_var(--day-shadow)] ring-4 ring-surface transition active:scale-95"
          >
            <Plus className="size-6" strokeWidth={2.4} />
          </button>
        </div>
        <Tab active={view.name === 'boards' || view.name === 'board' || view.name === 'inbox'} label="บอร์ด" onClick={() => onNavigate({ name: 'boards' })}>
          <NavMascot name="boards" active={view.name === 'boards' || view.name === 'board'} />
        </Tab>
        <Tab active={more} label="เมนู" onClick={onMenu}>
          <span className="flex size-7 items-center justify-center">
            <Menu className="size-[22px] text-ink-2" strokeWidth={more ? 2.3 : 1.9} />
          </span>
        </Tab>
      </div>
    </nav>
  )
}
