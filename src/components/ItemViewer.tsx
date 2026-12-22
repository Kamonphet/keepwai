import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Download, ExternalLink, Pin, Play, ScanText, Trash2, X } from 'lucide-react'
import type { Board, Item } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import { KIND_META } from '../lib/kinds'
import { formatBytes, hostOf, timeAgo } from '../lib/format'
import { downloadStored, isStored, useBlobUrlOnce, useMediaUrl } from '../lib/media'

interface Props {
  /** Items in the order the user saw them; arrows walk this list. */
  ids: string[] | null
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}

function Media({ item }: { item: Item }) {
  const poster = useMediaUrl(item.src)
  const video = useBlobUrlOnce(item.kind === 'video' ? item.fileData : undefined)

  if (item.kind === 'video' && video)
    return <video key={video} src={video} poster={poster} controls autoPlay className="max-h-[68dvh] w-full rounded-[12px] bg-night" />

  if ((item.kind === 'image' || item.kind === 'video') && poster)
    return (
      <div className="relative">
        <img src={poster} alt={item.title} className="mx-auto max-h-[68dvh] w-auto max-w-full rounded-[12px] object-contain" />
        {item.kind === 'video' && item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute inset-0 flex items-center justify-center"
            aria-label="เล่นวิดีโอ"
          >
            <span className="flex size-16 items-center justify-center rounded-full bg-surface/90 text-ink shadow-lift">
              <Play className="size-7 translate-x-0.5 fill-current" />
            </span>
          </a>
        )}
      </div>
    )

  const M = KIND_META[item.kind]
  return (
    <div className="flex h-40 items-center justify-center rounded-[12px]" style={{ background: M.bg, color: M.fg }}>
      <M.icon className="size-10" strokeWidth={1.5} />
    </div>
  )
}

function Editor({ item, boards }: { item: Item; boards: Board[] }) {
  const { updateItem, moveItem } = useKeepwai()
  const host = hostOf(item.url)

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
        aria-label="ชื่อ"
        className="w-full rounded-lg bg-transparent px-1 text-[19px] font-semibold leading-snug text-ink outline-none hover:bg-surface/60 focus:bg-surface focus:shadow-[0_0_0_3px_var(--day-ring)]"
      />

      {item.kind !== 'task' && (
        <textarea
          key={item.id + 'body'}
          defaultValue={item.body ?? ''}
          onBlur={(e) => {
            const b = e.target.value.trim()
            if (b !== (item.body ?? '')) updateItem(item.id, { body: b || undefined })
          }}
          rows={item.kind === 'note' ? 7 : 3}
          aria-label={item.kind === 'note' ? 'เนื้อหา' : 'รายละเอียด'}
          placeholder={item.kind === 'note' ? 'เนื้อหา' : 'รายละเอียด'}
          className="w-full resize-y rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[14px] leading-relaxed text-ink outline-none focus:border-accent/40 focus:shadow-[0_0_0_4px_var(--day-ring)]"
        />
      )}

      <dl className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[12.5px] text-mute">
        {host && (
          <div>
            <dt className="sr-only">เว็บไซต์</dt>
            <dd>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-accent-fg hover:underline">
                {host}
              </a>
            </dd>
          </div>
        )}
        {item.fileName && (
          <div>
            <dt className="sr-only">ไฟล์</dt>
            <dd className="max-w-[260px] truncate">{item.fileName}</dd>
          </div>
        )}
        {item.fileSize !== undefined && (
          <div>
            <dt className="sr-only">ขนาด</dt>
            <dd className="tabular">{formatBytes(item.fileSize)}</dd>
          </div>
        )}
        <div>
          <dt className="sr-only">บันทึกเมื่อ</dt>
          <dd>{timeAgo(item.createdAt)}</dd>
        </div>
      </dl>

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
            {(item.kind === 'image' || item.kind === 'video') && <Media key={item.id} item={item} />}
            <div className={item.kind === 'image' || item.kind === 'video' ? 'mt-4' : ''}>
              <Editor item={item} boards={active} />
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
