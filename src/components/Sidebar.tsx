import type { ReactNode } from 'react'
import { KindTile } from './KindTile'
import { useRef, useState } from 'react'
import { Archive, BellOff, BookOpen, BellRing, Download, Hash, Inbox, Monitor, Moon, Plus, Sun, Trash2, Upload, X, type LucideIcon } from 'lucide-react'
import { useColorScheme, type SchemePref } from '../lib/colorScheme'
import type { ItemKind, View } from '../types'
import { FILTER_ORDER, KIND_META } from '../lib/kinds'
import { useKeepwai } from '../store/KeepwaiProvider'
import { BackupError, backupFileName, exportBackup, readBackup } from '../lib/backup'
import { Logo } from './Logo'
import { confirmDialog } from '../lib/confirm'
import { AccountPanel } from './AccountPanel'

interface Props {
  view: View
  onNavigate: (v: View) => void
  onNewBoard: () => void
  kindCounts: Record<ItemKind | 'all', number>
  inboxCount: number
  tags: [string, number][]
  boardCount: number
  archivedCount: number
  trashedCount: number
  open: boolean
  onClose: () => void
  reminders: { supported: boolean; on: boolean; toggle: () => Promise<boolean> }
}

function NavButton({
  active,
  icon: Icon,
  visual,
  label,
  count,
  onClick,
  color,
}: {
  active: boolean
  icon?: LucideIcon
  /** Drawn in place of the line icon. */
  visual?: ReactNode
  label: string
  count?: number
  onClick: () => void
  color?: string
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`group flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[14px] transition-colors ${
        active ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(30_27_46/0.06),0_4px_14px_-6px_var(--day-shadow)]' : 'text-ink-2 hover:bg-surface/60'
      }`}
    >
      {visual ??
        (Icon && (
          <span className="flex size-7 shrink-0 items-center justify-center">
            <Icon
              className="size-[18px]"
              strokeWidth={active ? 2.2 : 1.8}
              style={{ color: active ? (color ?? 'var(--day-fg)') : undefined }}
            />
          </span>
        ))}
      <span className={`flex-1 text-left ${active ? 'font-semibold' : 'font-medium'}`}>{label}</span>
      {count !== undefined && (
        <span className={`tabular text-[12px] ${active ? 'text-accent-fg' : 'text-mute'}`}>{count}</span>
      )}
    </button>
  )
}

/** Small mascot drawn for a main menu entry. */
function NavMascot({ name, active }: { name: string; active: boolean }) {
  return (
    <img
      src={`/mascot/nav/${name}.webp`}
      alt=""
      width={28}
      height={28}
      className={`-my-1 size-7 shrink-0 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110 ${active ? 'scale-110' : ''}`}
    />
  )
}

const SCHEMES: { value: SchemePref; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'สว่าง', icon: Sun },
  { value: 'system', label: 'ตามระบบ', icon: Monitor },
  { value: 'dark', label: 'มืด', icon: Moon },
]

function Preferences({ reminders }: { reminders: Props['reminders'] }) {
  const { notify } = useKeepwai()
  const [scheme, setScheme] = useColorScheme()

  return (
    <div className="mt-auto space-y-2 pt-6">
      <AccountPanel />
      {reminders.supported && (
        <button
          role="switch"
          aria-checked={reminders.on}
          onClick={async () => {
            if (!(await reminders.toggle())) notify({ message: 'เบราว์เซอร์ไม่อนุญาตให้แจ้งเตือน' })
          }}
          className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-ink-2 transition hover:bg-surface/60"
        >
          {reminders.on ? <BellRing className="size-[18px] text-accent-fg" /> : <BellOff className="size-[18px]" strokeWidth={1.8} />}
          <span className="flex-1 text-left">เตือนกำหนดส่ง</span>
          <span className={`relative h-5 w-9 rounded-full transition ${reminders.on ? 'bg-accent' : 'bg-line'}`}>
            <span
              className={`absolute top-0.5 size-4 rounded-full bg-white shadow-card transition-[left] ${reminders.on ? 'left-[18px]' : 'left-0.5'}`}
            />
          </span>
        </button>
      )}
      <div className="flex rounded-[10px] bg-surface/50 p-0.5 ring-1 ring-line" role="radiogroup" aria-label="ธีม">
        {SCHEMES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            role="radio"
            aria-checked={scheme === value}
            aria-label={label}
            title={label}
            onClick={() => setScheme(value)}
            className={`flex flex-1 items-center justify-center rounded-[8px] py-1.5 transition ${
              scheme === value ? 'bg-surface text-accent-fg shadow-card' : 'text-mute hover:text-ink'
            }`}
          >
            <Icon className="size-4" />
          </button>
        ))}
      </div>
    </div>
  )
}

function BackupControls() {
  const { boards, items, getBlob, importAll, notify } = useKeepwai()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'export' | 'import' | null>(null)

  const doExport = async () => {
    setBusy('export')
    try {
      const blob = await exportBackup({ version: 1, boards, items }, getBlob)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = backupFileName()
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch {
      notify({ message: 'สำรองข้อมูลไม่สำเร็จ' })
    } finally {
      setBusy(null)
    }
  }

  const doImport = async (file: File) => {
    setBusy('import')
    try {
      const { snapshot, blobs } = await readBackup(file)
      const ok = await confirmDialog({
        title: 'แทนที่ข้อมูลในเครื่องนี้',
        body: `ข้อมูลปัจจุบันจะหายไป และใช้ ${snapshot.boards.length} บอร์ด ${snapshot.items.length} รายการจากไฟล์แทน`,
        confirmLabel: 'นำเข้า',
        danger: true,
      })
      if (!ok) return
      await importAll(snapshot, blobs)
      notify({ message: `นำเข้า ${snapshot.boards.length} บอร์ดแล้ว` })
    } catch (err) {
      notify({ message: err instanceof BackupError ? err.message : 'นำเข้าไม่สำเร็จ' })
    } finally {
      setBusy(null)
    }
  }

  const btn =
    'flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12.5px] font-medium text-ink-2 ring-1 ring-accent/15 transition hover:bg-surface hover:text-accent-fg disabled:opacity-60'

  return (
    <div className="pt-2">
      <div className="flex gap-1.5">
        <button onClick={doExport} disabled={!!busy} className={btn}>
          <Download className="size-4" />
          {busy === 'export' ? 'กำลังสำรอง…' : 'สำรองข้อมูล'}
        </button>
        <button onClick={() => input.current?.click()} disabled={!!busy} className={btn}>
          <Upload className="size-4" />
          {busy === 'import' ? 'กำลังนำเข้า…' : 'นำเข้า'}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) doImport(f)
        }}
      />
    </div>
  )
}

export function Sidebar(p: Props) {
  const is = (name: View['name'], kind?: string) =>
    p.view.name === name && (kind === undefined || (p.view.name === 'filter' && p.view.kind === kind))

  const go = (v: View) => {
    p.onNavigate(v)
    p.onClose()
  }

  return (
    <>
      <div
        onClick={p.onClose}
        className={`fixed inset-0 z-30 bg-night/20 backdrop-blur-[2px] transition-opacity lg:hidden ${
          p.open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />
      <aside
        className={`[view-transition-name:sidebar] glass-tint fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col overflow-y-auto border-r border-edge/80 px-4 pb-5 pt-5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          p.open ? 'translate-x-0 shadow-float' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-1">
          <button onClick={() => go({ name: 'home' })} aria-label="Keepwai หน้าแรก">
            <Logo />
          </button>
          <button onClick={p.onClose} className="rounded-lg p-1.5 text-mute hover:bg-surface lg:hidden" aria-label="ปิดเมนู">
            <X className="size-5" />
          </button>
        </div>

        <button
          onClick={() => {
            p.onNewBoard()
            p.onClose()
          }}
          className="mt-6 flex items-center justify-center gap-2 rounded-[12px] bg-accent px-4 py-2.5 text-[14px] font-semibold text-on-accent shadow-[0_8px_20px_-8px_var(--day-glow)] transition hover:bg-accent-hover active:scale-[0.98]"
        >
          <Plus className="size-[18px]" strokeWidth={2.4} />
          บอร์ดใหม่
        </button>

        <nav className="mt-6 space-y-0.5" aria-label="หลัก">
          <NavButton active={is('home')} visual={<NavMascot name="home" active={is('home')} />} label="หน้าแรก" onClick={() => go({ name: 'home' })} />
          <NavButton active={is('inbox')} icon={Inbox} label="กล่องรับ" count={p.inboxCount} onClick={() => go({ name: 'inbox' })} />
          <NavButton
            active={is('boards')}
            visual={<NavMascot name="boards" active={is('boards')} />}
            label="บอร์ดของฉัน"
            count={p.boardCount}
            onClick={() => go({ name: 'boards' })}
          />
          <NavButton
            active={is('archive')}
            icon={Archive}
            label="คลังเก็บ"
            count={p.archivedCount}
            onClick={() => go({ name: 'archive' })}
          />
          <NavButton active={is('trash')} icon={Trash2} label="ถังขยะ" count={p.trashedCount} onClick={() => go({ name: 'trash' })} />
          <NavButton active={is('docs')} icon={BookOpen} label="คู่มือ" onClick={() => go({ name: 'docs' })} />
        </nav>

        <div className="mt-7 px-3 text-[12px] font-semibold text-mute">ตัวกรอง</div>
        <nav className="mt-2 space-y-0.5" aria-label="ประเภท">
          {FILTER_ORDER.map((k) => {
            const m = KIND_META[k]
            return (
              <NavButton
                key={k}
                active={is('filter', k)}
                visual={<KindTile kind={k} active={is('filter', k)} />}
                label={m.label}
                count={p.kindCounts[k]}
                onClick={() => go({ name: 'filter', kind: k })}
              />
            )
          })}
        </nav>

        {p.tags.length > 0 && (
          <>
            <div className="mt-7 px-3 text-[12px] font-semibold text-mute">แท็ก</div>
            <nav className="mt-2 flex flex-wrap gap-1 px-2" aria-label="แท็ก">
              {p.tags.slice(0, 12).map(([tag, n]) => {
                const on = p.view.name === 'tag' && p.view.tag === tag
                return (
                  <button
                    key={tag}
                    onClick={() => go({ name: 'tag', tag })}
                    aria-current={on ? 'page' : undefined}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-medium transition ${
                      on ? 'bg-accent text-on-accent' : 'bg-surface/60 text-ink-2 hover:bg-surface hover:text-accent-fg'
                    }`}
                  >
                    <Hash className="size-3 opacity-60" />
                    {tag}
                    <span className={`tabular text-[11px] ${on ? 'opacity-80' : 'text-mute'}`}>{n}</span>
                  </button>
                )
              })}
            </nav>
          </>
        )}

        <Preferences reminders={p.reminders} />
        <BackupControls />
      </aside>
    </>
  )
}
