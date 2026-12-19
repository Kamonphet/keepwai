import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, ChevronDown, X } from 'lucide-react'
import type { Board } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import { clearInbox, readInbox, type InboxEntry } from '../storage/indexedDb'
import { draftFromFile, draftsFromText, type Draft } from '../lib/universalSave'
import { KIND_META } from '../lib/kinds'
import { formatBytes } from '../lib/format'

const URL_IN_TEXT = /https?:\/\/\S+/i

/** Turns one shared payload into drafts, the same way pasting it would. */
async function draftsFromEntry(e: InboxEntry): Promise<Draft[]> {
  const drafts: Draft[] = []
  for (const f of e.files) drafts.push(await draftFromFile(f))

  // Android often puts the link inside `text` and leaves `url` empty.
  const url = e.url || e.text.match(URL_IN_TEXT)?.[0] || ''
  if (url) {
    const [d] = draftsFromText(url)
    if (d) {
      if (d.kind === 'link' && e.title.trim()) d.title = e.title.trim().slice(0, 140)
      drafts.push(d)
    }
    const rest = e.text.replace(url, '').trim()
    if (rest && rest !== e.title.trim()) drafts.push(...draftsFromText(rest))
  } else if (e.text.trim() || e.title.trim()) {
    drafts.push(...draftsFromText([e.title, e.text].filter((s) => s.trim()).join('\n')))
  }
  return drafts
}

interface Props {
  boards: Board[]
  onDone: (boardId?: string) => void
  onCreateBoard: () => void
}

export function ShareSheet({ boards, onDone, onCreateBoard }: Props) {
  const { addDrafts, notify } = useKeepwai()
  const ref = useRef<HTMLDialogElement>(null)
  const [entries, setEntries] = useState<InboxEntry[] | null>(null)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [picked, setPicked] = useState('')

  // The Inbox (if offered) stays first and is the default; other boards follow by last use.
  const recent = useMemo(
    () => [...boards].sort((a, b) => Number(!!b.system) - Number(!!a.system) || b.updatedAt - a.updatedAt),
    [boards],
  )
  const target = boards.some((b) => b.id === picked) ? picked : recent[0]?.id

  useEffect(() => {
    let alive = true
    readInbox()
      .then(async (list) => {
        const all = (await Promise.all(list.map(draftsFromEntry))).flat()
        if (!alive) return
        setEntries(list)
        setDrafts(all)
        if (!list.length) onDone()
      })
      .catch(() => alive && onDone())
    return () => {
      alive = false
    }
  }, [onDone])

  useEffect(() => {
    const d = ref.current
    if (d && entries?.length && !d.open) d.showModal()
  }, [entries])

  const finish = async (save: boolean) => {
    if (save && target && drafts.length) {
      const created = addDrafts(target, drafts)
      notify({ message: `บันทึก ${created.length} รายการลง “${boards.find((b) => b.id === target)?.title}” แล้ว` })
    }
    if (entries) await clearInbox(entries.map((e) => e.id)).catch(() => {})
    ref.current?.close()
    onDone(save ? target : undefined)
  }

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        finish(false)
      }}
      className="m-auto w-[min(460px,calc(100vw-24px))] rounded-[18px] bg-transparent p-0 backdrop:bg-night/30 backdrop:backdrop-blur-[3px]"
      aria-labelledby="share-title"
    >
      <div className="animate-pop rounded-[18px] bg-surface/95 p-5 shadow-float ring-1 ring-edge backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <h2 id="share-title" className="text-[17px] font-semibold text-ink">
            บันทึกจากการแชร์
          </h2>
          <button onClick={() => finish(false)} className="rounded-lg p-1.5 text-mute hover:bg-tint-50 hover:text-ink" aria-label="ปิด">
            <X className="size-5" />
          </button>
        </div>

        <ul className="mt-4 space-y-1.5">
          {drafts.map((d, i) => {
            const M = KIND_META[d.kind]
            return (
              <li key={i} className="flex items-center gap-2.5 rounded-[12px] bg-tint-50 p-2 pr-2.5">
                {d.src ? (
                  <img src={d.src} alt="" className="size-10 shrink-0 rounded-[8px] object-cover" />
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[8px]" style={{ background: M.bg, color: M.fg }}>
                    <M.icon className="size-5" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-ink">{d.title}</span>
                  <span className="block text-[12px] text-mute">
                    {M.label}
                    {d.fileSize !== undefined && ` · ${formatBytes(d.fileSize)}`}
                  </span>
                </span>
                <button
                  onClick={() => setDrafts((all) => all.filter((_, j) => j !== i))}
                  className="rounded-full p-1 text-mute hover:bg-surface hover:text-ink"
                  aria-label="เอาออก"
                >
                  <X className="size-4" />
                </button>
              </li>
            )
          })}
        </ul>

        <div className="mt-4 flex items-center gap-2">
          {boards.length > 0 ? (
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">บันทึกลงบอร์ด</span>
              <select
                value={target}
                onChange={(e) => setPicked(e.target.value)}
                className="h-10 w-full cursor-pointer appearance-none truncate rounded-[10px] bg-surface pl-3 pr-8 text-[13.5px] font-medium text-ink-2 ring-1 ring-line outline-none focus:ring-accent/50"
              >
                {recent.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 size-4 text-mute" />
            </label>
          ) : (
            <span className="flex-1" />
          )}
          <button
            onClick={() => (target ? finish(true) : onCreateBoard())}
            disabled={!drafts.length && !!target}
            className="flex h-10 items-center gap-1.5 rounded-[10px] bg-accent px-4 text-[14px] font-semibold text-on-accent transition hover:bg-accent-hover disabled:opacity-50"
          >
            {target ? 'บันทึก' : 'สร้างบอร์ด'}
            <ArrowUp className="size-4" strokeWidth={2.4} />
          </button>
        </div>
      </div>
    </dialog>
  )
}
