import { useEffect, useMemo, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type KeyboardEvent } from 'react'
import { ArrowUp, ChevronDown, ImagePlus, Loader2, Plus, X } from 'lucide-react'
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
const URL_LINE = /^https?:\/\/\S+$/i

const isEditable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

const allLinks = (t: string) => {
  const lines = t.trim().split(/\s*\n\s*/).filter(Boolean)
  return lines.length > 0 && lines.every((l) => URL_LINE.test(l))
}

const append = (cur: string, add: string) => (cur.trim() ? cur.replace(/\s+$/, '') + '\n' : '') + add.trim()

const linesOf = (t: string) => t.split(/\s*\n\s*/).map((l) => l.trim()).filter(Boolean)

/**
 * Everything typed and attached becomes one card: the first picture (or file) is its main one,
 * the first link its address, the text its details. Only a checklist typed on its own still
 * becomes one card per task.
 */
function compose(heading: string, link: string, text: string, files: Draft[]): Draft[] {
  const h = heading.trim()
  const body = text.trim()
  const lines = linesOf(link)
  const links = lines.filter((l) => URL_LINE.test(l))
  // Anything in the link box that is not a link is kept with the details.
  const stray = lines.filter((l) => !URL_LINE.test(l)).join('\n')
  const details = [body, stray].filter(Boolean).join('\n\n') || undefined

  if (!files.length && !links.length) {
    if (!details) return h ? [{ kind: 'note', title: h }] : []
    const fromText = draftsFromText(details)
    if (!h && fromText.every((d) => d.kind === 'task')) return fromText
    return [h ? { kind: 'note', title: h, body: details } : fromText[0]]
  }

  const main = files.find((f) => f.kind === 'image') ?? files[0]
  const extras = files.filter((f) => f !== main)
  const [first, ...rest] = links
  const base: Draft = main ?? draftsFromText(first)[0]
  return [
    {
      ...base,
      title: h || base.title,
      url: first ?? base.url,
      links: rest.length ? rest : undefined,
      body: details,
      extras: extras.length ? extras : undefined,
    },
  ]
}

const field =
  'w-full rounded-[10px] border border-line bg-surface/90 text-[14px] text-ink outline-none transition placeholder:text-mute focus:border-accent/40 focus:shadow-[0_0_0_4px_var(--day-ring)]'

export function AddCard({ boards, boardId: fixedBoardId, initialBoardId, onCreateBoard, onSaved, autoFocus }: Props) {
  const { addDrafts, notify } = useKeepwai()
  const [heading, setHeading] = useState('')
  const [link, setLink] = useState('')
  const [text, setText] = useState('')
  const [files, setFiles] = useState<Draft[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [picked, setPicked] = useState<string>(initialBoardId ?? '')
  const root = useRef<HTMLElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const headingRef = useRef<HTMLInputElement>(null)
  const linkRef = useRef<HTMLTextAreaElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const depth = useRef(0)

  // The Inbox (if offered) stays first and is the default; other boards follow by last use.
  const recent = useMemo(
    () => [...boards].sort((a, b) => Number(!!b.system) - Number(!!a.system) || b.updatedAt - a.updatedAt),
    [boards],
  )
  const target = fixedBoardId ?? (boards.some((b) => b.id === picked) ? picked : recent[0]?.id)
  const targetBoard = boards.find((b) => b.id === target)

  const pending = useMemo(() => compose(heading, link, text, files), [heading, link, text, files])
  const linkKind = useMemo(() => (allLinks(link) ? draftsFromText(linesOf(link)[0])[0]?.kind : undefined), [link])
  const LinkIcon = KIND_META[linkKind ?? 'link'].icon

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

  /** Pasted or dropped text: links go to the link field, anything else to the text. */
  const takeText = (t: string) => {
    if (!t.trim()) return
    if (allLinks(t)) {
      setLink((cur) => append(cur, t))
      linkRef.current?.focus()
    } else {
      setText((cur) => append(cur, t))
      textarea.current?.focus()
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
        takeText(t)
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
      headingRef.current?.focus()
      return
    }
    const created = addDrafts(target, pending)
    setHeading('')
    setLink('')
    setText('')
    setFiles([])
    notify({ message: `บันทึก ${created.length} รายการลง “${targetBoard?.title}” แล้ว` })
    onSaved?.()
  }

  /** Enter moves on to the next field; Ctrl/⌘+Enter saves from anywhere. */
  const onFieldKey = (next?: () => void) => (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      save()
    } else if (next) {
      e.preventDefault()
      next()
    }
  }

  const pasteFiles = (e: ReactClipboardEvent) => {
    const list = [...e.clipboardData.files]
    if (list.length) {
      e.preventDefault()
      ingestFiles(list)
    }
  }

  const pick = () => fileInput.current?.click()
  const hasFiles = files.length > 0 || busy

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
        takeText(e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'))
      }}
      className={`relative rounded-card border-[1.5px] border-dashed p-4 transition-colors duration-200 ${
        over ? 'border-accent bg-tint' : 'border-accent/30 bg-tint-50/70 hover:border-accent/50'
      }`}
      aria-label="เพิ่มการ์ด"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-[10px] bg-accent text-on-accent">
          <Plus className="size-[18px]" strokeWidth={2.4} />
        </span>
        <h2 className="text-[15px] font-semibold text-ink">เพิ่มการ์ด</h2>
      </div>

      <div className="mt-3 space-y-2">
        <input
          ref={headingRef}
          autoFocus={autoFocus}
          value={heading}
          onChange={(e) => setHeading(e.target.value)}
          onKeyDown={onFieldKey(() => linkRef.current?.focus())}
          onPaste={pasteFiles}
          maxLength={120}
          placeholder="ชื่อหัวข้อ"
          aria-label="ชื่อหัวข้อ"
          className={`${field} h-10 px-3 font-semibold placeholder:font-normal`}
        />

        <label className="relative block">
          <span className="sr-only">ลิงก์</span>
          <LinkIcon
            className={`pointer-events-none absolute left-3 top-[12px] size-4 transition-colors ${linkKind ? '' : 'text-mute'}`}
            style={linkKind ? { color: KIND_META[linkKind].fg } : undefined}
          />
          <textarea
            ref={linkRef}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={onFieldKey()}
            onPaste={pasteFiles}
            rows={Math.min(6, Math.max(1, link.split('\n').length))}
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="ลิงก์เว็บ วิดีโอ หรือรูป"
            className={`${field} block resize-none py-[9px] pl-9 pr-3 leading-[1.5]`}
          />
        </label>

        <textarea
          ref={textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onFieldKey()}
          onPaste={pasteFiles}
          rows={3}
          placeholder="ข้อความ"
          aria-label="ข้อความ"
          className={`${field} block resize-none px-3 py-2.5 leading-relaxed`}
        />

        <div
          role={hasFiles ? undefined : 'button'}
          tabIndex={hasFiles ? undefined : 0}
          onClick={hasFiles ? undefined : pick}
          onKeyDown={(e) => {
            if (!hasFiles && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault()
              pick()
            }
          }}
          aria-label={hasFiles ? 'ไฟล์ที่แนบ' : 'แนบรูปหรือไฟล์'}
          className={`group/drop relative overflow-hidden rounded-[14px] border-[1.5px] border-dashed outline-none transition-all duration-200 focus-visible:shadow-[0_0_0_4px_var(--day-ring)] ${
            over
              ? 'scale-[1.015] border-accent bg-surface shadow-lift'
              : 'border-accent/30 bg-surface/55 hover:border-accent/60 hover:bg-surface/90'
          } ${hasFiles ? 'p-2.5' : 'cursor-pointer'}`}
        >
          {!hasFiles ? (
            <div className="flex items-center gap-3 px-3.5 py-3 lg:flex-col lg:gap-2 lg:py-5 lg:text-center">
              <span
                className={`relative flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-tint text-accent-fg transition-transform duration-300 group-hover/drop:-translate-y-0.5 group-hover/drop:rotate-[-4deg] lg:size-12 ${
                  over ? '-translate-y-1 rotate-[-6deg]' : ''
                }`}
              >
                <ImagePlus className="size-5 lg:size-[22px]" strokeWidth={2} />
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-accent text-on-accent ring-2 ring-surface">
                  <Plus className="size-2.5" strokeWidth={3.2} />
                </span>
              </span>
              <p className="text-[13px] leading-snug text-ink-2">
                <span className="hidden lg:inline">{over ? 'ปล่อยเพื่อแนบ' : 'ลากรูปหรือไฟล์มาวาง'}</span>
                <span className="lg:hidden">แนบรูปหรือไฟล์</span>
                <span className="hidden text-mute lg:block">
                  หรือ <span className="font-semibold text-accent-fg underline decoration-accent/30 underline-offset-[3px]">เลือกไฟล์</span>
                </span>
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2" aria-live="polite">
              {files.map((d, i) => {
                const M = KIND_META[d.kind]
                const ext = d.fileName?.split('.').pop()?.slice(0, 4).toUpperCase()
                return (
                  <li key={`f${i}`} className="animate-pop group/tile relative aspect-square" title={`${d.fileName ?? d.title}${d.fileSize !== undefined ? ` · ${formatBytes(d.fileSize)}` : ''}`}>
                    {d.src ? (
                      <img src={d.src} alt={d.fileName ?? d.title} className="size-full rounded-[10px] object-cover ring-1 ring-line" />
                    ) : (
                      <span className="flex size-full flex-col items-center justify-center gap-1 rounded-[10px] ring-1 ring-line" style={{ background: M.bg, color: M.fg }}>
                        <M.icon className="size-5" />
                        {ext && <span className="text-[10px] font-bold tracking-wide">{ext}</span>}
                      </span>
                    )}
                    <button
                      onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}
                      className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-surface shadow-card transition hover:scale-110"
                      aria-label={`เอา ${d.fileName ?? d.title} ออก`}
                    >
                      <X className="size-3" strokeWidth={2.8} />
                    </button>
                  </li>
                )
              })}
              {busy && (
                <li className="flex aspect-square items-center justify-center rounded-[10px] bg-tint-50 text-accent-fg ring-1 ring-line" aria-label="กำลังอ่านไฟล์">
                  <Loader2 className="size-5 animate-spin" />
                </li>
              )}
              <li className="aspect-square">
                <button
                  onClick={pick}
                  className="flex size-full items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-accent/35 text-accent-fg transition hover:border-accent hover:bg-tint-50"
                  aria-label="แนบเพิ่ม"
                >
                  <Plus className="size-5" />
                </button>
              </li>
            </ul>
          )}
        </div>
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
      </div>

      <div className="mt-3 flex items-center gap-2">
        {!fixedBoardId && boards.length > 0 ? (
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
        ) : (
          <span className="flex-1" />
        )}

        <button
          onClick={save}
          disabled={busy}
          className="flex h-9 items-center gap-1.5 rounded-[10px] bg-accent px-3.5 text-[13.5px] font-semibold text-on-accent transition hover:bg-accent-hover active:scale-[0.97] disabled:opacity-60"
        >
          {target ? 'บันทึก' : 'สร้างบอร์ด'}
          {pending.length > 1 && <span className="tabular rounded-full bg-on-accent/20 px-1.5 text-[11.5px]">{pending.length}</span>}
          <ArrowUp className="size-4" strokeWidth={2.4} />
        </button>
      </div>
    </section>
  )
}
