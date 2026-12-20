import { Mascot } from './Mascot'
import { useState } from 'react'
import { CalendarClock, CheckCircle2, FolderKanban, HardDrive, History } from 'lucide-react'
import type { Item } from '../types'
import { KIND_META } from '../lib/kinds'
import { daysUntil, dueLabel, formatBytes, greeting } from '../lib/format'
import { useMediaUrl } from '../lib/media'
import type { StorageInfo } from '../store/KeepwaiProvider'

export interface DueTask {
  task: Item
  boardTitle: string
}

interface Props {
  boardCount: number
  storage: StorageInfo | null
  tasksDone: number
  tasksTotal: number
  recent: Item[]
  due: DueTask[]
  resurface: Item[]
  onToggleTask: (id: string) => void
  onOpenBoard: (id: string) => void
  onOpenItem: (index: number) => void
}

function ago(ts: number) {
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  if (days >= 365) return `${Math.floor(days / 365)} ปีก่อน`
  if (days >= 60) return `${Math.floor(days / 30)} เดือนก่อน`
  return `${days} วันก่อน`
}

function ResurfaceCard({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const M = KIND_META[item.kind]
  const [failed, setFailed] = useState(false)
  const src = useMediaUrl(item.src)
  return (
    <li>
      <button
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-[12px] bg-surface/75 p-2 pr-3 text-left ring-1 ring-edge transition hover:bg-surface"
      >
        <span className="size-11 shrink-0 overflow-hidden rounded-[9px]">
          {src && !failed ? (
            <img src={src} alt="" className="size-full object-cover" onError={() => setFailed(true)} />
          ) : (
            <span className="flex size-full items-center justify-center" style={{ background: M.bg, color: M.fg }}>
              <M.icon className="size-5" strokeWidth={1.8} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-medium text-ink">{item.title}</span>
          <span className="block text-[11.5px] text-mute">{ago(item.createdAt)}</span>
        </span>
      </button>
    </li>
  )
}

export function Hero({ boardCount, storage, tasksDone, tasksTotal, due, resurface, onToggleTask, onOpenBoard, onOpenItem }: Props) {
  const now = new Date()
  const date = now.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' })
  const usedPct = storage?.quota ? Math.min(100, (storage.used / storage.quota) * 100) : 0

  return (
    <section className="relative mt-3 rounded-[24px] md:mt-12">
      {/* Layer 1: the card, clipped to its rounded shape, with a day-coloured stage on the right. */}
      <div
        aria-hidden
        className="absolute inset-0 overflow-hidden rounded-[24px] bg-[color-mix(in_srgb,var(--day-50)_70%,var(--color-surface))] ring-1 ring-edge"
      >
        <div
          className="absolute -bottom-40 left-1/4 size-[420px] rounded-full opacity-70 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--day-100) 0%, transparent 70%)' }}
        />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute bottom-0 right-0 h-[64%] w-[176px] md:hidden">
          <defs>
            <linearGradient id="hero-hill" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" style={{ stopColor: 'color-mix(in srgb, var(--day-200) 85%, var(--color-surface))' }} />
              <stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--day-300) 90%, var(--day-500))' }} />
            </linearGradient>
          </defs>
          <path d="M0,100 C4,58 26,16 64,6 C80,2 92,3 100,6 L100,100 Z" fill="url(#hero-hill)" />
        </svg>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-y-0 right-0 hidden h-full md:block md:w-[360px] lg:w-[380px] 2xl:w-[520px]"
        >
          <defs>
            <linearGradient id="hero-stage" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" style={{ stopColor: 'color-mix(in srgb, var(--day-200) 85%, var(--color-surface))' }} />
              <stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--day-300) 90%, var(--day-500))' }} />
            </linearGradient>
          </defs>
          <path d="M34,0 C14,18 6,38 16,58 C25,76 10,90 18,100 L100,100 L100,0 Z" fill="url(#hero-stage)" />
        </svg>
      </div>

      {/* Layer 2: the mascot. On wider screens it is cut only by the card's bottom edge, so it rises out of the top. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 [clip-path:inset(-240px_-240px_0_-240px)]">
        <span className="animate-bob absolute -right-1 -top-9 hidden size-[18px] md:block rotate-12 rounded-[5px] bg-[var(--day-300)] shadow-sm [animation-delay:-1.1s] md:right-[310px] md:top-8 2xl:right-[450px]" />
        <span className="animate-bob absolute right-[150px] top-[-26px] hidden size-[26px] -rotate-12 rounded-[7px] bg-surface shadow-card ring-1 ring-edge [animation-delay:-2s] md:block 2xl:right-[180px]" />
        <Mascot
          pose="hello"
          size={360}
          className="animate-bob absolute -bottom-9 right-1 size-[156px] drop-shadow-[0_16px_24px_color-mix(in_srgb,var(--day-deep)_30%,transparent)] md:bottom-auto md:-top-[52px] md:right-4 md:size-[300px] lg:size-[320px] 2xl:right-12 2xl:size-[370px]"
        />
      </div>

      {/* Layer 3: the content, kept clear of the stage. */}
      <div className="relative px-5 py-6 sm:px-8 sm:py-8 md:min-h-[240px] md:pr-[330px] lg:pr-[350px] 2xl:pr-[500px]">
        <div className="pr-[112px] md:pr-0">
        <div className="flex items-end justify-between gap-6">
          <div className="animate-rise">
            <p className="text-[13.5px] font-medium text-accent-deep/80">{date}</p>
            <h1 className="mt-1 text-[28px] font-semibold leading-[1.2] min-[400px]:text-[32px] tracking-[-0.03em] text-ink sm:text-[44px]">{greeting(now)}</h1>
          </div>
        </div>

        <dl className="animate-rise mt-6 grid w-fit grid-cols-[auto_auto] gap-y-5 [animation-delay:90ms] md:mt-7 md:grid-cols-[auto_auto_auto] md:gap-y-0">
          <div className="pr-5">
            <dt className="flex items-center gap-1.5 text-[12.5px] text-mute">
              <FolderKanban className="size-3.5 text-accent-fg" />
              บอร์ด
            </dt>
            <dd className="tabular mt-1 text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">{boardCount}</dd>
          </div>
          <div className="order-3 col-span-2 md:order-none md:col-span-1 md:border-l md:border-accent/15 md:px-5">
            <dt className="flex items-center gap-1.5 text-[12.5px] text-mute">
              <HardDrive className="size-3.5 text-accent-fg" />
              พื้นที่ที่ใช้
            </dt>
            <dd className="mt-1 flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="tabular text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">
                {storage ? formatBytes(storage.used) : '—'}
              </span>
              {!!storage?.quota && (
                <span className="tabular hidden text-[12px] text-mute 2xl:inline">/ {formatBytes(storage.quota)}</span>
              )}
            </dd>
            <div className="mt-2 h-1 max-w-[140px] overflow-hidden rounded-full bg-accent/10">
              <div className="h-full rounded-full bg-accent/70" style={{ width: `${Math.max(2, usedPct)}%` }} />
            </div>
          </div>
          <div className="border-l border-accent/15 pl-5">
            <dt className="flex items-center gap-1.5 whitespace-nowrap text-[12.5px] text-mute">
              <CheckCircle2 className="size-3.5 text-accent-fg" />
              งานที่เสร็จ
            </dt>
            <dd className="mt-1 flex items-baseline gap-1">
              <span className="tabular text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">{tasksDone}</span>
              <span className="tabular text-[13px] text-mute">/{tasksTotal}</span>
            </dd>
          </div>
        </dl>
        </div>

      {due.length > 0 && (
        <div className="animate-rise relative mt-4 [animation-delay:150ms]">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
            <CalendarClock className="size-4 text-accent-fg" />
            ใกล้ถึงกำหนด
          </h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-3">
            {due.map(({ task, boardTitle }) => {
              const late = daysUntil(task.due!) < 0
              return (
                <li key={task.id} className="flex items-center gap-2.5 rounded-[12px] bg-surface/75 px-3 py-2.5 ring-1 ring-edge">
                  <input
                    type="checkbox"
                    checked={!!task.done}
                    onChange={() => onToggleTask(task.id)}
                    aria-label={task.title}
                    className="size-[17px] shrink-0 cursor-pointer accent-accent"
                  />
                  <button onClick={() => onOpenBoard(task.boardId)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[13.5px] font-medium text-ink">{task.title}</span>
                    <span className="block truncate text-[11.5px] text-mute">{boardTitle}</span>
                  </button>
                  <span
                    className={`tabular shrink-0 rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold ${
                      late ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-300' : 'bg-tint text-accent-deep'
                    }`}
                  >
                    {dueLabel(task.due!)}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {resurface.length > 0 && (
        <div className="animate-rise relative mt-4 [animation-delay:200ms]">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
            <History className="size-4 text-accent-fg" />
            ย้อนดู
          </h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-3">
            {resurface.map((it, i) => (
              <ResurfaceCard key={it.id} item={it} onOpen={() => onOpenItem(i)} />
            ))}
          </ul>
        </div>
      )}
      </div>
    </section>
  )
}
