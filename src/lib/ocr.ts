import { useEffect, useRef } from 'react'
import type { Page, Worker } from 'tesseract.js'
import type { Item } from '../types'
import { isStored, storedId } from './media'

/** Reads text from saved images in the background so search can find it. */

type GetBlob = (id: string) => Promise<Blob | undefined>
type Save = (id: string, patch: Partial<Item>) => void

const IDLE_CLOSE_MS = 60_000
const MAX_TEXT = 8_000

let workerPromise: Promise<Worker> | null = null
let closeTimer: ReturnType<typeof setTimeout> | undefined

function getWorker() {
  clearTimeout(closeTimer)
  // Loaded on first use: the engine and language data are about 7 MB, served from /ocr.
  workerPromise ??= import('tesseract.js').then(({ createWorker, OEM }) =>
    createWorker(['tha', 'eng'], OEM.LSTM_ONLY, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/core',
      langPath: '/ocr/lang',
      workerBlobURL: false,
    }),
  )
  return workerPromise
}

/** Frees the engine's memory once nothing has needed it for a while. */
function closeSoon() {
  clearTimeout(closeTimer)
  closeTimer = setTimeout(async () => {
    const w = workerPromise
    workerPromise = null
    if (w) (await w.catch(() => null))?.terminate()
  }, IDLE_CLOSE_MS)
}

/** Tesseract puts spaces between Thai words (and sometimes letters); Thai is written without them. */
export function cleanOcrText(raw: string) {
  return raw
    .replace(/(?<=[\u0E00-\u0E7F])[ \t]+(?=[\u0E00-\u0E7F])/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
    .slice(0, MAX_TEXT)
}

/** Lines the engine is unsure of are mostly noise read from photos, so only confident lines are kept. */
const MIN_LINE_CONFIDENCE = 70

export function confidentText(page: Page) {
  const lines: string[] = []
  for (const block of page.blocks ?? [])
    for (const para of block.paragraphs)
      for (const line of para.lines) {
        // Numbers alone (page numbers, stray marks read as digits) are not worth searching.
        const letters = line.text.match(/\p{L}/gu)?.length ?? 0
        if (line.confidence >= MIN_LINE_CONFIDENCE && letters >= 3) lines.push(line.text)
      }
  return cleanOcrText(lines.join('\n'))
}

/** The engine reads few formats (not WebP or SVG), so every image is redrawn as PNG first. */
async function asPng(blob: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(blob)
  const canvas = new OffscreenCanvas(bmp.width, bmp.height)
  const ctx = canvas.getContext('2d')!
  // Transparent areas become white, the way text on them is meant to be seen.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, bmp.width, bmp.height)
  ctx.drawImage(bmp, 0, 0)
  bmp.close()
  return canvas.convertToBlob({ type: 'image/png' })
}

/** Only images the app holds itself; images on other sites cannot be read across origins. */
export const needsOcr = (it: Item) =>
  it.kind === 'image' && !it.ocrAt && !!it.src && (it.src.startsWith('/images/') || isStored(it.src))

async function imageOf(src: string, getBlob: GetBlob): Promise<Blob | undefined> {
  if (isStored(src)) return getBlob(storedId(src))
  const res = await fetch(src)
  // A missing file comes back as the app's HTML page.
  const type = res.headers.get('content-type') ?? ''
  return res.ok && type.startsWith('image/') ? res.blob() : undefined
}

const idle = () =>
  new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 4000 }) : setTimeout(r, 300)))

/**
 * Works through images not read yet, one at a time, while the page is visible.
 * Each result is saved on the item, so an image is read once per device.
 */
export function useOcrQueue(items: Item[], ready: boolean, getBlob: GetBlob, save: Save) {
  const running = useRef(false)
  const failed = useRef(new Set<string>())
  const latest = useRef(items)
  latest.current = items
  // Saving a result changes items, so the loop runs on and only stops when the app unmounts.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!ready || running.current) return
    if (!items.some((it) => needsOcr(it) && !failed.current.has(it.id))) return
    running.current = true

    ;(async () => {
      try {
        for (;;) {
          if (!alive.current) return
          if (document.visibilityState !== 'visible') {
            await new Promise<void>((r) => document.addEventListener('visibilitychange', () => r(), { once: true }))
            continue
          }
          const next = latest.current.find((it) => needsOcr(it) && !failed.current.has(it.id))
          if (!next) return
          await idle()
          try {
            const blob = await imageOf(next.src!, getBlob)
            if (!blob) {
              save(next.id, { ocrAt: Date.now() })
              continue
            }
            const worker = await getWorker()
            const { data } = await worker.recognize(await asPng(blob), {}, { text: true, blocks: true })
            // Still there and still the same image?
            const now = latest.current.find((it) => it.id === next.id)
            if (now && now.src === next.src) {
              const text = confidentText(data)
              save(next.id, { ocrText: text || undefined, ocrAt: Date.now() })
            }
          } catch {
            // Try again next session rather than looping on a broken image or a failed engine load.
            failed.current.add(next.id)
          }
        }
      } finally {
        running.current = false
        closeSoon()
      }
    })()
  }, [items, ready, getBlob, save])
}
