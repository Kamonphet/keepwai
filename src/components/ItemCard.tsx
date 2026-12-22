import { useState } from 'react'
import { Check, ChevronDown, Download, ExternalLink, Image as ImageIcon, Link2, Paperclip, Pin, PinOff, Play, Trash2 } from 'lucide-react'
import type { Board, Item } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import { KIND_META } from '../lib/kinds'
import { formatBytes, hostOf, timeAgo } from '../lib/format'
import { downloadStored, isStored, useMediaUrl } from '../lib/media'
import { tagsOf } from '../lib/tags'
import { linksOf, mediaOf } from '../lib/parts'
import { CheckRow } from './Checklist'

function Visual({ item }: { item: Item }) {
  const [failed, setFailed] = useState(false)
  const src = useMediaUrl(item.src)
  const M = KIND_META[item.kind]
  if (!item.src || failed)
    return (
      <div className="flex aspect-[4/3] items-center justify-center" style={{ background: M.bg, color: M.fg }}>
        <M.icon className="size-8 opacity-70" strokeWidth={1.5} />
      </div>
    )
  return (
    <div className="relative min-h-24 bg-tint-50">
      {src && <img src={src} alt={item.title} loading="lazy" onError={() => setFailed(true)} className="block w-full" />}
      {item.kind === 'video' && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-surface/85 text-ink shadow-lift backdrop-blur transition group-hover/item:scale-110">
            <Play className="size-5 translate-x-0.5 fill-current" />
          </span>
        </span>
      )}
    </div>
  )
}

/** A link's cover image, from another site: hidden if it fails, and no referrer is sent. */
function Cover({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <div className="aspect-[1.91/1] overflow-hidden bg-tint-50">
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="size-full object-cover"
      />
    </div>
  )
}

/** What else the card holds, shown once it holds more than its main thing. */
function Parts({ item }: { item: Item }) {
  const links = linksOf(item).length
  const media = mediaOf(item)
  const pictures = media.filter((m) => m.kind === 'image').length
  const files = media.length - pictures
  if (links + media.length < 2) return null
  const parts = [
    { n: links, icon: Link2, label: 'ลิงก์' },
    { n: pictures, icon: ImageIcon, label: 'รูป' },
    { n: files, icon: Paperclip, label: 'ไฟล์' },
  ].filter((p) => p.n > 0)
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {parts.map(({ n, icon: Icon, label }) => (
        <li key={label} className="tabular flex items-center gap-1 rounded-md bg-tint-50 px-1.5 py-0.5 text-[11.5px] font-medium text-ink-2" aria-label={`${label} ${n}`}>
          <Icon className="size-3.5 text-accent-fg" />
          {n}
        </li>
      ))}
    </ul>
  )
}

const iconButton =
  'flex size-8 items-center justify-center rounded-[9px] bg-surface/90 text-ink-2 shadow-card backdrop-blur hover:text-accent-fg'

interface Props {
  item: Item
  boardTitle?: string
  index?: number
  onOpen?: () => void
  onTag?: (tag: string) => void
  /** Selection mode: a click toggles the card instead of opening it. */
  selecting?: boolean
  selected?: boolean
  onSelect?: () => void
  /** Offers a quick "move to board" picker, used in the Inbox. */
  moveTargets?: Board[]
}

export function ItemCard({ item, boardTitle, index = 0, onOpen, onTag, selecting, selected, onSelect, moveTargets }: Props) {
  const { removeItem, toggleTask, notify, setPinned, moveItem } = useKeepwai()
  const M = KIND_META[item.kind]
  const host = hostOf(item.url)
  const canDownload = isStored(item.fileData)
  const tags = tagsOf(item)
  const clickable = selecting || (!!onOpen && item.kind !== 'task')
  const media = item.kind === 'image' || item.kind === 'video' || (item.kind === 'link' && !!item.preview?.image)
  // On phones the action buttons are always shown, so text cards keep room for them.
  const actions = 2 + Number(!!item.url) + Number(canDownload)
  const roomForActions = media || selecting ? '' : 'max-sm:pr-[calc(var(--acts)*36px-10px)]'

  return (
    <article
      className={`group/item animate-rise relative overflow-hidden rounded-card bg-surface shadow-card transition-shadow hover:shadow-lift ${
        selected ? 'ring-2 ring-accent' : 'ring-1 ring-line/80'
      }`}
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms`, ['--acts' as string]: actions }}
    >
      {clickable && (
        <button
          onClick={selecting ? onSelect : onOpen}
          className="absolute inset-0 z-0 rounded-card"
          aria-label={selecting ? `เลือก ${item.title}` : `เปิด ${item.title}`}
          aria-pressed={selecting ? !!selected : undefined}
        />
      )}

      <div className="pointer-events-none relative">
        {(item.kind === 'image' || item.kind === 'video') && <Visual item={item} />}
        {item.kind === 'link' && item.preview?.image && <Cover src={item.preview.image} />}

        <div className="p-3.5">
          {item.kind === 'task' ? (
            <ul className={`-mx-1.5 ${roomForActions} ${selecting ? '' : 'pointer-events-auto'}`}>
              <CheckRow task={item} onToggle={() => toggleTask(item.id)} />
            </ul>
          ) : (
            <div className={`flex items-start gap-2.5 ${roomForActions}`}>
              {item.kind !== 'image' && item.kind !== 'video' && (
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[9px]" style={{ background: M.bg, color: M.fg }}>
                  <M.icon className="size-4" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h4 className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink">{item.title}</h4>
                {item.kind === 'note' && item.body && (
                  <p className="mt-1.5 line-clamp-6 whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{item.body}</p>
                )}
                {host && <p className="mt-0.5 truncate text-[12px] text-mute">{item.preview?.site ?? host}</p>}
                {item.kind !== 'note' && item.body && (
                  <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{item.body}</p>
                )}
                {item.preview?.description && (
                  <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-relaxed text-ink-2">{item.preview.description}</p>
                )}
                {item.kind === 'file' && item.fileSize !== undefined && (
                  <p className="tabular mt-0.5 text-[12px] text-mute">{formatBytes(item.fileSize)}</p>
                )}
                <Parts item={item} />
              </div>
            </div>
          )}

          {tags.length > 0 && (
            <ul className={`mt-2 flex flex-wrap gap-1 ${selecting ? '' : 'pointer-events-auto'}`}>
              {tags.map((t) => (
                <li key={t}>
                  <button
                    onClick={() => onTag?.(t)}
                    className="rounded-md bg-tint-50 px-1.5 py-0.5 text-[11.5px] font-medium text-accent-fg hover:bg-tint"
                  >
                    #{t}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-2.5 flex items-center gap-2 text-[11.5px] text-mute">
            {item.pinned && <Pin className="spring size-3.5 shrink-0 fill-current text-accent-fg" aria-label="ปักหมุด" />}
            {boardTitle && <span className="truncate rounded-md bg-tint-50 px-1.5 py-0.5 font-medium text-ink-2">{boardTitle}</span>}
            <span className="shrink-0">{timeAgo(item.createdAt)}</span>
          </div>

          {moveTargets && moveTargets.length > 0 && !selecting && (
            <label className="pointer-events-auto relative mt-3 block">
              <span className="sr-only">ย้ายไปบอร์ด</span>
              <select
                value=""
                onChange={(e) => e.target.value && moveItem(item.id, e.target.value)}
                className="h-8 w-full cursor-pointer appearance-none rounded-[9px] bg-tint-50 pl-2.5 pr-8 text-[12.5px] font-medium text-ink-2 ring-1 ring-line outline-none hover:ring-accent/40 focus:ring-accent/50"
              >
                <option value="">ย้ายไปบอร์ด…</option>
                {moveTargets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-2 size-4 text-mute" />
            </label>
          )}
        </div>
      </div>

      {selecting ? (
        <span
          className={`pointer-events-none absolute right-2.5 top-2.5 z-10 flex size-6 items-center justify-center rounded-full border-2 shadow-card transition ${
            selected ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface/80 backdrop-blur'
          }`}
        >
          {selected && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      ) : (
        <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover/item:opacity-100 max-sm:opacity-100">
          <button
            onClick={() => setPinned([item.id], !item.pinned)}
            className={iconButton}
            aria-label={item.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}
            aria-pressed={!!item.pinned}
          >
            {item.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
          </button>
          {item.url && (
            <a href={item.url} target="_blank" rel="noopener noreferrer" className={iconButton} aria-label="เปิดลิงก์">
              <ExternalLink className="size-4" />
            </a>
          )}
          {canDownload && (
            <button
              onClick={async () => {
                if (!(await downloadStored(item.fileData!, item.fileName))) notify({ message: 'ไม่พบไฟล์นี้ในเครื่อง' })
              }}
              className={iconButton}
              aria-label="ดาวน์โหลด"
            >
              <Download className="size-4" />
            </button>
          )}
          <button onClick={() => removeItem(item.id)} className={`${iconButton} hover:text-rose-600`} aria-label="ลบ">
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
    </article>
  )
}
