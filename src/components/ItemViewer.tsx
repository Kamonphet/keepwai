import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Download, ExternalLink, ImagePlus, Link2, Loader2, Pin, Play, Plus, ScanText, Trash2, X } from 'lucide-react'
import type { Attachment, Board, Item } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import { KIND_META } from '../lib/kinds'
import { formatBytes, hostOf, timeAgo } from '../lib/format'
import { downloadStored, isStored, useBlobUrlOnce, useMediaUrl } from '../lib/media'
import { linksOf, mediaOf, withParts } from '../lib/parts'
import { draftsFromText } from '../lib/universalSave'

interface Props {
  /** Items in the order the user saw them; arrows walk this list. */
  ids: string[] | null
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}

/** An online video or a picture from the web: the card's address shows it, nothing is attached. */
function OnlineMedia({ item }: { item: Item }) {
  const poster = useMediaUrl(item.src)
  if (!poster) return null
  return (
    <div className="relative">
      <img src={poster} alt={item.title} className="mx-auto max-h-[60dvh] w-auto max-w-full rounded-[12px] object-contain" />
      {item.kind === 'video' && item.url && (
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 flex items-center justify-center" aria-label="เล่นวิดีโอ">
          <span className="flex size-16 items-center justify-center rounded-full bg-surface/90 text-ink shadow-lift">
            <Play className="size-7 translate-x-0.5 fill-current" />
          </span>
        </a>
      )}
    </div>
  )
}

/** The picture or video picked from the card's attachments, shown large. */
function Stage({ m }: { m: Attachment }) {
  const poster = useMediaUrl(m.src)
  const video = useBlobUrlOnce(m.kind === 'video' ? m.data : undefined)
  if (m.kind === 'video' && video)
    return <video key={video} src={video} poster={poster} controls autoPlay className="max-h-[60dvh] w-full rounded-[12px] bg-night" />
  if (poster) return <img src={poster} alt={m.name} className="mx-auto max-h-[60dvh] w-auto max-w-full rounded-[12px] object-contain" />
  const M = KIND_META[m.kind]
  return (
    <div className="flex h-40 items-center justify-center rounded-[12px]" style={{ background: M.bg, color: M.fg }}>
      <M.icon className="size-10" strokeWidth={1.5} />
    </div>
  )
}

function Tile({ m, active, onShow, onRemove }: { m: Attachment; active: boolean; onShow: () => void; onRemove: () => void }) {
  const { notify } = useKeepwai()
  const src = useMediaUrl(m.src)
  const M = KIND_META[m.kind]
  const ext = m.name.includes('.') ? m.name.split('.').pop()?.slice(0, 4).toUpperCase() : undefined
  const open = async () => {
    if (m.kind !== 'file') return onShow()
    if (!m.data || !(await downloadStored(m.data, m.name))) notify({ message: 'ไม่พบไฟล์นี้ในเครื่อง' })
  }
  return (
    <li className="group/tile relative aspect-square" title={`${m.name}${m.size !== undefined ? ` · ${formatBytes(m.size)}` : ''}`}>
      <button
        onClick={open}
        className={`block size-full overflow-hidden rounded-[10px] transition ${active ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'ring-1 ring-line hover:ring-accent/50'}`}
        aria-label={m.kind === 'file' ? `ดาวน์โหลด ${m.name}` : `ดู ${m.name}`}
      >
        {src ? (
          <span className="relative block size-full">
            <img src={src} alt="" className="size-full object-cover" />
            {m.kind === 'video' && (
              <span className="absolute inset-0 flex items-center justify-center">
                <Play className="size-5 fill-surface text-surface drop-shadow" />
              </span>
            )}
          </span>
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-1" style={{ background: M.bg, color: M.fg }}>
            {m.kind === 'file' ? <Download className="size-5" /> : <M.icon className="size-5" />}
            {ext && <span className="text-[10px] font-bold tracking-wide">{ext}</span>}
          </span>
        )}
      </button>
      <button
        onClick={onRemove}
        className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-surface opacity-0 shadow-card transition hover:scale-110 focus-visible:opacity-100 group-hover/tile:opacity-100 max-sm:opacity-100"
        aria-label={`เอา ${m.name} ออก`}
      >
        <X className="size-3" strokeWidth={2.8} />
      </button>
    </li>
  )
}

const field =
  'w-full rounded-[10px] border border-line bg-surface text-ink outline-none transition placeholder:text-mute focus:border-accent/40 focus:shadow-[0_0_0_4px_var(--day-ring)]'
const URL_LINE = /^https?:\/\/\S+$/i

function Links({ item }: { item: Item }) {
  const { updateItem, notify } = useKeepwai()
  const links = linksOf(item)
  const [draft, setDraft] = useState('')
  const save = (next: string[]) => updateItem(item.id, withParts(item, next, mediaOf(item)))

  const add = () => {
    const lines = draft.split(/\s+/).filter(Boolean)
    if (!lines.length) return
    const good = lines.filter((l) => URL_LINE.test(l))
    if (good.length < lines.length) notify({ message: 'ใส่ได้เฉพาะลิงก์ที่ขึ้นต้นด้วย http' })
    if (good.length) save([...links, ...good.filter((l) => !links.includes(l))])
    setDraft(good.length < lines.length ? lines.filter((l) => !URL_LINE.test(l)).join(' ') : '')
  }

  return (
    <div className="space-y-1.5">
      {links.length > 0 && (
        <ul className="space-y-1">
          {links.map((url) => {
            const kind = draftsFromText(url)[0]?.kind ?? 'link'
            const M = KIND_META[kind]
            return (
              <li key={url} className="group/link flex items-center gap-2 rounded-[10px] bg-surface px-2.5 py-1.5 ring-1 ring-line">
                <M.icon className="size-4 shrink-0" style={{ color: M.fg }} />
                <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[13.5px] text-accent-fg hover:underline">
                  <span className="font-medium">{hostOf(url)}</span>
                  <span className="text-mute">{url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '')}</span>
                </a>
                <button
                  onClick={() => save(links.filter((l) => l !== url))}
                  className="rounded-md p-1 text-mute opacity-0 transition hover:bg-tint-50 hover:text-rose-600 focus-visible:opacity-100 group-hover/link:opacity-100 max-sm:opacity-100"
                  aria-label={`เอาลิงก์ ${hostOf(url)} ออก`}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <label className="relative block">
        <span className="sr-only">เพิ่มลิงก์</span>
        <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              add()
            }
          }}
          onBlur={add}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="เพิ่มลิงก์"
          className={`${field} h-9 pl-9 pr-3 text-[13.5px]`}
        />
      </label>
    </div>
  )
}

function MediaGrid({ item, shown, onShow }: { item: Item; shown: number; onShow: (i: number) => void }) {
  const { updateItem, attachFiles, notify } = useKeepwai()
  const media = mediaOf(item)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const depth = useRef(0)

  const attach = async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    try {
      await attachFiles(item.id, files)
    } catch {
      notify({ message: 'แนบไฟล์ไม่สำเร็จ' })
    } finally {
      setBusy(false)
    }
  }
  const remove = (i: number) => {
    updateItem(item.id, withParts(item, linksOf(item), media.filter((_, j) => j !== i)))
    if (shown >= i && shown > 0) onShow(shown - 1)
  }
  const pick = () => input.current?.click()

  return (
    <div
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
      onDrop={(e) => {
        e.preventDefault()
        depth.current = 0
        setOver(false)
        attach([...e.dataTransfer.files])
      }}
      className={`rounded-[14px] border-[1.5px] border-dashed transition-all duration-200 ${
        over ? 'scale-[1.01] border-accent bg-tint-50' : 'border-accent/25'
      } ${media.length || busy ? 'p-2.5' : ''}`}
    >
      {media.length || busy ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-2">
          {media.map((m, i) => (
            <Tile key={m.id + (m.src ?? m.data ?? '')} m={m} active={i === shown && m.kind !== 'file'} onShow={() => onShow(i)} onRemove={() => remove(i)} />
          ))}
          {busy && (
            <li className="flex aspect-square items-center justify-center rounded-[10px] bg-tint-50 text-accent-fg ring-1 ring-line" aria-label="กำลังแนบ">
              <Loader2 className="size-5 animate-spin" />
            </li>
          )}
          <li className="aspect-square">
            <button
              onClick={pick}
              className="flex size-full items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-accent/35 text-accent-fg transition hover:border-accent hover:bg-tint-50"
              aria-label="แนบรูปหรือไฟล์"
            >
              <Plus className="size-5" />
            </button>
          </li>
        </ul>
      ) : (
        <button onClick={pick} className="group/drop flex w-full items-center gap-3 rounded-[13px] px-3.5 py-3 text-left transition hover:bg-tint-50/70">
          <span className="relative flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-tint text-accent-fg transition-transform duration-300 group-hover/drop:-translate-y-0.5 group-hover/drop:rotate-[-4deg]">
            <ImagePlus className="size-[18px]" />
          </span>
          <span className="text-[13px] text-ink-2">{over ? 'ปล่อยเพื่อแนบ' : 'แนบรูปหรือไฟล์'}</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          attach([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
    </div>
  )
}

function Editor({ item, boards, shown, onShow }: { item: Item; boards: Board[]; shown: number; onShow: (i: number) => void }) {
  const { updateItem, moveItem } = useKeepwai()
  const isNote = item.kind === 'note'

  return (
    <div className="space-y-3">
      <input
        key={item.id + item.title}
        defaultValue={item.title}
        onBlur={(e) => {
          const t = e.target.value.trim()
          if (t && t !== item.title) updateItem(item.id, { title: t })
          else e.target.value = item.title
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        aria-label="ชื่อหัวข้อ"
        placeholder="ชื่อหัวข้อ"
        className={`${field} h-11 px-3 text-[17px] font-semibold`}
      />

      {item.kind !== 'task' && (
        <>
          <textarea
            key={item.id + 'body'}
            defaultValue={item.body ?? ''}
            onBlur={(e) => {
              const b = e.target.value.trim()
              if (b !== (item.body ?? '')) updateItem(item.id, { body: b || undefined })
            }}
            rows={isNote ? 7 : 3}
            aria-label={isNote ? 'เนื้อหา' : 'รายละเอียด'}
            placeholder={isNote ? 'เนื้อหา' : 'รายละเอียด'}
            className={`${field} block resize-y px-3 py-2.5 text-[14px] leading-relaxed`}
          />
          <Links item={item} />
          <MediaGrid item={item} shown={shown} onShow={onShow} />
        </>
      )}

      {item.ocrText && (
        <details className="group rounded-[10px] bg-tint-50 px-3 py-2 ring-1 ring-line">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[12.5px] font-semibold text-ink-2">
            <ScanText className="size-4 text-accent-fg" />
            ข้อความในรูป
            <ChevronDown className="ml-auto size-4 text-mute transition group-open:rotate-180" />
          </summary>
          <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-line text-[13px] leading-relaxed text-ink-2 select-text">{item.ocrText}</p>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="relative block w-full max-w-[260px]">
          <span className="sr-only">ย้ายไปบอร์ด</span>
          <select
            value={item.boardId}
            onChange={(e) => moveItem(item.id, e.target.value)}
            className="h-9 w-full cursor-pointer appearance-none truncate rounded-[10px] bg-surface pl-3 pr-8 text-[13px] font-medium text-ink-2 ring-1 ring-line outline-none hover:ring-accent/40 focus:ring-accent/50"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 size-4 text-mute" />
        </label>
        <span className="text-[12.5px] text-mute">{timeAgo(item.createdAt)}</span>
      </div>
    </div>
  )
}

export function ItemViewer({ ids, index, onIndex, onClose }: Props) {
  const { items, boards, removeItem, notify, setPinned } = useKeepwai()
  const ref = useRef<HTMLDialogElement>(null)
  const touchX = useRef<number | null>(null)
  const [open, setOpen] = useState(false)

  const list = (ids ?? []).map((id) => items.find((it) => it.id === id)).filter((it): it is Item => !!it)
  const i = Math.min(index, list.length - 1)
  const item = list[i]
  const active = boards.filter((b) => b.status === 'active' || b.id === item?.boardId)
  const [shown, setShown] = useState<{ id: string; at: number }>({ id: '', at: 0 })
  const media = item ? mediaOf(item) : []
  const visual = media.map((m, n) => [m, n] as const).filter(([m]) => m.kind !== 'file')
  const wanted = shown.id === item?.id ? shown.at : (visual[0]?.[1] ?? 0)
  const shownAt = media[wanted] && media[wanted].kind !== 'file' ? wanted : (visual[0]?.[1] ?? -1)
  const stage = shownAt >= 0 ? media[shownAt] : undefined

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (ids && !d.open) {
      d.showModal()
      setOpen(true)
    }
    if (!ids && d.open) d.close()
  }, [ids])

  // Close once the last item in the list is gone (deleted or filtered out).
  useEffect(() => {
    if (open && ids && !item) onClose()
  }, [open, ids, item, onClose])

  const step = (delta: number) => {
    const next = i + delta
    if (next >= 0 && next < list.length) onIndex(next)
  }

  const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setOpen(false)
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      onKeyDown={(e) => {
        if (isTyping(e.target)) return
        if (e.key === 'ArrowRight') step(1)
        if (e.key === 'ArrowLeft') step(-1)
      }}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null || isTyping(e.target)) return
        const dx = e.changedTouches[0].clientX - touchX.current
        touchX.current = null
        if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1)
      }}
      className="m-auto max-h-[calc(100dvh-24px)] w-[min(880px,calc(100vw-24px))] overflow-visible bg-transparent p-0 backdrop:bg-night/45 backdrop:backdrop-blur-[4px]"
      aria-label={item?.title}
    >
      {item && (
        <div className="relative">
        <div className="animate-pop flex bg-surface/95 ring-1 ring-edge backdrop-blur-xl max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-[18px] shadow-float">
          <header className="flex items-center gap-1 border-b border-accent/10 px-3 py-2.5">
            <span className="flex items-center gap-1.5 px-1.5 text-[13px] font-medium text-ink-2">
              {(() => {
                const M = KIND_META[item.kind]
                return <M.icon className="size-4" style={{ color: M.fg }} />
              })()}
              <span className="tabular text-mute">
                {i + 1}/{list.length}
              </span>
            </span>
            <span className="flex-1" />
            {item.url && (
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-ink-2 hover:bg-surface hover:text-accent-fg" aria-label="เปิดลิงก์">
                <ExternalLink className="size-[18px]" />
              </a>
            )}
            {isStored(item.fileData) && (
              <button
                onClick={async () => {
                  if (!(await downloadStored(item.fileData!, item.fileName))) notify({ message: 'ไม่พบไฟล์นี้ในเครื่อง' })
                }}
                className="rounded-lg p-2 text-ink-2 hover:bg-surface hover:text-accent-fg"
                aria-label="ดาวน์โหลด"
              >
                <Download className="size-[18px]" />
              </button>
            )}
            <button
              onClick={() => setPinned([item.id], !item.pinned)}
              className={`rounded-lg p-2 hover:bg-surface ${item.pinned ? 'text-accent-fg' : 'text-ink-2 hover:text-accent-fg'}`}
              aria-label={item.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}
              aria-pressed={!!item.pinned}
            >
              <Pin className={`size-[18px] ${item.pinned ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={() => removeItem(item.id)}
              className="rounded-lg p-2 text-ink-2 hover:bg-surface hover:text-rose-600"
              aria-label="ลบ"
            >
              <Trash2 className="size-[18px]" />
            </button>
            <button onClick={onClose} className="rounded-lg p-2 text-ink-2 hover:bg-surface hover:text-ink" aria-label="ปิด">
              <X className="size-5" />
            </button>
          </header>

          <div className="relative overflow-y-auto p-4 sm:p-5">
            {stage ? (
              <Stage key={stage.id + (stage.src ?? '')} m={stage} />
            ) : (
              !media.length && (item.kind === 'image' || item.kind === 'video') && <OnlineMedia key={item.id} item={item} />
            )}
            <div className={stage || (!media.length && item.src && (item.kind === 'image' || item.kind === 'video')) ? 'mt-4' : ''}>
              <Editor item={item} boards={active} shown={shownAt} onShow={(n) => setShown({ id: item.id, at: n })} />
            </div>
          </div>
        </div>

          {list.length > 1 && (
            <>
              <button
                onClick={() => step(-1)}
                disabled={i === 0}
                className="absolute left-0 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-surface text-ink shadow-lift transition hover:text-accent-fg disabled:opacity-0 max-sm:hidden"
                aria-label="ก่อนหน้า"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                onClick={() => step(1)}
                disabled={i === list.length - 1}
                className="absolute right-0 top-1/2 flex size-10 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full bg-surface text-ink shadow-lift transition hover:text-accent-fg disabled:opacity-0 max-sm:hidden"
                aria-label="ถัดไป"
              >
                <ChevronRight className="size-5" />
              </button>
            </>
          )}
        </div>
      )}
    </dialog>
  )
}
