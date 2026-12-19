export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`
}

const rtf = new Intl.RelativeTimeFormat('th', { numeric: 'auto' })

export function timeAgo(ts: number, now = Date.now()): string {
  const diff = (ts - now) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return 'เมื่อสักครู่'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day')
  return new Date(ts).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
}

export function hostOf(url?: string): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function greeting(date = new Date()): string {
  const h = date.getHours()
  if (h < 5) return 'ดึกแล้วนะ'
  if (h < 12) return 'อรุณสวัสดิ์'
  if (h < 17) return 'สวัสดีตอนบ่าย'
  return 'สวัสดีตอนเย็น'
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A local date as YYYY-MM-DD, the format task due dates use. */
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Whole days from today to a YYYY-MM-DD date; negative when it has passed. */
export function daysUntil(due: string, now = new Date()): number {
  const [y, m, d] = due.split('-').map(Number)
  const target = new Date(y, m - 1, d).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.round((target - today) / 86_400_000)
}

export function dueLabel(due: string, now = new Date()): string {
  const n = daysUntil(due, now)
  if (n < 0) return `เลยกำหนด ${-n} วัน`
  if (n === 0) return 'วันนี้'
  if (n === 1) return 'พรุ่งนี้'
  if (n < 7) return `อีก ${n} วัน`
  const [y, m, d] = due.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
}

export const fold =(s: string) => s.toLocaleLowerCase('th').normalize('NFC')
