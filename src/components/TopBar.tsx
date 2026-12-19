import { useEffect, useRef } from 'react'
import { Menu, Search, X } from 'lucide-react'

interface Props {
  query: string
  onQuery: (q: string) => void
  onMenu: () => void
}

export function TopBar({ query, onQuery, onMenu }: Props) {
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  return (
    <header className="glass sticky top-0 z-20 flex items-center gap-3 border-x-0 border-t-0 border-b-line/70 px-4 py-3 sm:px-6 lg:px-8">
      <button onClick={onMenu} className="-ml-1 rounded-lg p-2 text-ink-2 hover:bg-tint-50 lg:hidden" aria-label="เปิดเมนู">
        <Menu className="size-5" />
      </button>

      <label className="group relative flex h-11 w-full max-w-[560px] items-center rounded-[12px] border border-line bg-surface/80 pl-11 pr-3 transition focus-within:border-accent/40 focus-within:bg-surface focus-within:shadow-[0_0_0_4px_var(--day-ring)]">
        <Search className="pointer-events-none absolute left-3.5 size-[18px] text-mute group-focus-within:text-accent-fg" />
        <input
          ref={input}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              onQuery('')
              e.currentTarget.blur()
            }
          }}
          placeholder="ค้นหาลิงก์ รูป ไฟล์ โน้ต"
          className="h-full w-full bg-transparent text-[14.5px] text-ink outline-none placeholder:text-mute"
          aria-label="ค้นหา"
        />
        {query ? (
          <button onClick={() => onQuery('')} className="rounded-md p-1 text-mute hover:bg-tint-50 hover:text-ink" aria-label="ล้างคำค้น">
            <X className="size-4" />
          </button>
        ) : (
          <kbd className="hidden shrink-0 items-center gap-0.5 rounded-md border border-line bg-tint-50 px-1.5 py-0.5 font-sans text-[11.5px] font-medium text-mute sm:flex">
            {isMac ? '⌘' : 'Ctrl'} K
          </kbd>
        )}
      </label>
    </header>
  )
}
