import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, ChevronDown, Paperclip, Plus, X } from 'lucide-react'
import type { Board } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import { draftFromFile, draftsFromText, type Draft } from '../lib/universalSave'
import { KIND_META } from '../lib/kinds'
import { formatBytes } from '../lib/format'

interface Props {
  boards: Board[]
  /** When set, everything is saved to this board and the picker is hidden. */
  boardId?: string
  /** Board selected at first in the picker. */
  initialBoardId?: string
  onCreateBoard: () => void
  /** Called after something was saved. */
  onSaved?: () => void
  autoFocus?: boolean
}

const NEW_BOARD = '__new'

const isEditable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

/**
 * Applies the typed heading. One thing gets it as its title; several lines of text become one note
 * under it; a heading alone becomes a note.
 */
function withHeading(heading: string, text: string, files: Draft[], textDrafts: Draft[]): Draft[] {
  if (!heading) return [...files, ...textDrafts]
  const body = text.trim()
  if (!files.length && !textDrafts.length) return [{ kind: 'note', title: heading }]
  if (textDrafts.length > 1 && textDrafts.every((d) => d.kind === 'note' || d.kind === 'link')) {
    return [...files, { kind: 'note', title: heading, body }]
  }
  const all = [...files, ...textDrafts]
  if (all.length !== 1) return all
  const [only] = all
  return [{ ...only, title: heading, ...(only.kind === 'note' ? { body } : {}) }]
}

export function AddCard({ boards, boardId: fixedBoardId, initialBoardId, onCreateBoard, onSaved, autoFocus }: Props) {
  const { addDrafts, notify } = useKeepwai()
  const [heading, setHeading] = useState('')
  const [text, setText] = useState('')
  const [files, setFiles] = useState<Draft[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [picked, setPicked] = useState<string>(initialBoardId ?? '')
  const root = useRef<HTMLElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const depth = useRef(0)

  // The Inbox (if offered) stays first and is the default; other boards follow by last use.
  const recent = useMemo(
    () => [...boards].sort((a, b) => Number(!!b.system) - Number(!!a.system) || b.updatedAt - a.updatedAt),
    [boards],
  )
  const target = fixedBoardId ?? (boards.some((b) => b.id === picked) ? picked : recent[0]?.id)
  const targetBoard = boards.find((b) => b.id === target)

  const textDrafts = useMemo(() => draftsFromText(text), [text])
  const pending = withHeading(heading.trim(), text, files, textDrafts)
  const shownText = pending.slice(files.length)

  const ingestFiles = async (list: File[]) => {
    if (!list.length) return
    setBusy(true)
    try {
      const drafts = await Promise.all(list.map(draftFromFile))
      setFiles((f) => [...f, ...drafts])
    } catch {
      notify({ message: 'อ่านไฟล์ไม่สำเร็จ' })
    } finally {
      setBusy(false)
    }
  }

  // Paste anywhere on the page (outside other inputs) lands here.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      // A hidden copy (e.g. the desktop one on a phone) leaves the paste to the visible one.
      if (!e.clipboardData || isEditable(e.target) || !root.current?.getClientRects().length) return
      const list = [...e.clipboardData.files]
      if (list.length) {
        e.preventDefault()
        ingestFiles(list)
        return
      }
      const t = e.clipboardData.getData('text/plain')
      if (t) {
        e.preventDefault()
        setText((cur) => (cur ? cur + '\n' : '') + t)
        textarea.current?.focus()
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  const save = () => {
    if (!target) {
      onCreateBoard()
      return
    }
    if (!pending.length) {
      textarea.current?.focus()
      return
    }
    const created = addDrafts(target, pending)
    setHeading('')
    setText('')
    setFiles([])
    notify({ message: `บันทึก ${created.length} รายการลง “${targetBoard?.title}” แล้ว` })
    onSaved?.()
  }

  return (
    <section
      ref={root}
      onDragEnter={(e) => {
        e.preventDefault()
        depth.current++
        setOver(true)
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1)
        if (!depth.current) setOver(false)
      }}
      onDrop={async (e) => {
        e.preventDefault()
        depth.current = 0
        setOver(false)
        const dropped = [...e.dataTransfer.files]
        if (dropped.length) return ingestFiles(dropped)
        const asText = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')).trim()
        if (asText) setText((cur) => (cur ? cur + '\n' : '') + asText)
      }}
      className={`relative overflow-hidden rounded-card border-[1.5px] border-dashed p-4 transition-all duration-200 ${
        over ? 'scale-[1.01] border-accent bg-tint shadow-lift' : 'border-accent/30 bg-tint-50/70 hover:border-accent/50'
      }`}
      aria-label="เพิ่มการ์ด"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-[10px] bg-accent text-on-accent">
          <Plus className="size-[18px]" strokeWidth={2.4} />
        </span>
        <h2 className="text-[15px] font-semibold text-ink">เพิ่มการ์ด</h2>
      </div>

      <input
        value={heading}
        onChange={(e) => setHeading(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (e.ctrlKey || e.metaKey) save()
            else textarea.current?.focus()
          }
        }}
        maxLength={120}
        placeholder="ชื่อหัวข้อ"
        aria-label="ชื่อหัวข้อ"
        className="mt-3 h-10 w-full rounded-[10px] border border-line bg-surface/90 px-3 text-[14px] font-semibold text-ink outline-none transition placeholder:font-normal placeholder:text-mute focus:border-accent/40 focus:shadow-[0_0_0_4px_var(--day-ring)]"
      />

      <textarea
        ref={textarea}
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          const list = [...e.clipboardData.files]
          if (list.length) {
            e.preventDefault()
            ingestFiles(list)
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            save()
          }
        }}
        rows={3}
        placeholder="วางลิงก์ ข้อความ หรือรูป"
        className="mt-2 w-full resize-none rounded-[10px] border border-line bg-surface/90 px-3 py-2.5 text-[14px] leading-relaxed text-ink outline-none transition placeholder:text-mute focus:border-accent/40 focus:shadow-[0_0_0_4px_var(--day-ring)]"
      />

      {(pending.length > 0 || busy) && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-live="polite">
          {files.map((d, i) => {
            const M = KIND_META[d.kind]
            return (
              <li key={`f${i}`} className="animate-pop flex max-w-full items-center gap-1.5 rounded-full bg-surface py-1 pl-1 pr-2 text-[12px] ring-1 ring-line">
                {d.src ? (
                  <img src={d.src} alt="" className="size-6 rounded-full object-cover" />
                ) : (
                  <span className="flex size-6 items-center justify-center rounded-full" style={{ background: M.bg, color: M.fg }}>
                    <M.icon className="size-3.5" />
                  </span>
                )}
                <span className="truncate font-medium text-ink-2">{d.fileName ?? d.title}</span>
                {d.fileSize !== undefined && <span className="tabular text-mute">{formatBytes(d.fileSize)}</span>}
                <button
                  onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}
                  className="rounded-full p-0.5 text-mute hover:bg-tint-50 hover:text-ink"
                  aria-label="เอาออก"
                >
                  <X className="size-3" />
                </button>
              </li>
            )
          })}
          {shownText.map((d, i) => {
            const M = KIND_META[d.kind]
            return (
              <li
                key={`t${i}`}
                className="flex max-w-full items-center gap-1.5 rounded-full py-1 pl-2 pr-2.5 text-[12px] font-medium"
                style={{ background: M.bg, color: M.fg }}
              >
                <M.icon className="size-3.5 shrink-0" />
                <span className="truncate">{d.title}</span>
              </li>
            )
          })}
          {busy && <li className="rounded-full bg-surface px-2.5 py-1 text-[12px] text-mute ring-1 ring-line">กำลังอ่านไฟล์…</li>}
        </ul>
      )}

      <div className="mt-3 flex items-center gap-2">
        <button
          onClick={() => fileInput.current?.click()}
          className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-ink-2 transition hover:bg-surface hover:text-accent-fg"
          aria-label="แนบไฟล์"
          title="แนบไฟล์"
        >
          <Paperclip className="size-[18px]" />
        </button>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            ingestFiles([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />

        {!fixedBoardId && boards.length > 0 && (
          <div className="min-w-0 flex-1">
            <label className="relative block w-full max-w-[230px]">
              <span className="sr-only">บันทึกลงบอร์ด</span>
              <select
                value={target}
                onChange={(e) => (e.target.value === NEW_BOARD ? onCreateBoard() : setPicked(e.target.value))}
                className="h-9 w-full cursor-pointer appearance-none truncate rounded-[10px] bg-surface/80 pl-3 pr-8 text-[13px] font-medium text-ink-2 ring-1 ring-line outline-none hover:ring-accent/40 focus:ring-accent/50"
              >
                {recent.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
                <option value={NEW_BOARD}>+ บอร์ดใหม่</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 size-4 text-mute" />
            </label>
          </div>
        )}
        {fixedBoardId && <span className="flex-1" />}

        <button
          onClick={save}
          disabled={busy}
          className="flex h-9 items-center gap-1.5 rounded-[10px] bg-accent px-3.5 text-[13.5px] font-semibold text-on-accent transition hover:bg-accent-hover active:scale-[0.97] disabled:opacity-60"
        >
          {target ? 'บันทึก' : 'สร้างบอร์ด'}
          <ArrowUp className="size-4" strokeWidth={2.4} />
        </button>
      </div>

      {over && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-tint/70 backdrop-blur-[2px]">
          <span className="animate-pop rounded-full bg-surface px-4 py-2 text-[14px] font-semibold text-accent-fg shadow-card">วางเพื่อบันทึก</span>
        </div>
      )}
    </section>
  )
}
