import { useCallback, useEffect, useState } from 'react'
import type { Item } from '../types'
import { dateKey, daysUntil } from './format'

const ON_KEY = 'keepwai:remind'
const SENT_KEY = 'keepwai:reminded'
const HOUR = 3_600_000

export const canNotify = () => typeof window !== 'undefined' && 'Notification' in window

/** Tasks that are due today or late, and not done. */
export const dueNow = (items: Item[]) => items.filter((t) => t.kind === 'task' && !t.done && t.due && daysUntil(t.due) <= 0)

/** Ids already announced today, so each task is announced at most once a day. */
function sentToday(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}') as { day?: string; ids?: string[] }
    return raw.day === dateKey() ? new Set(raw.ids) : new Set()
  } catch {
    return new Set()
  }
}

async function show(title: string, body: string, boardId: string) {
  const options: NotificationOptions = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'keepwai-due',
    data: { url: `/#/board/${encodeURIComponent(boardId)}` },
  }
  // Android only shows notifications made through the service worker.
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
  if (reg) return reg.showNotification(title, options)
  const n = new Notification(title, options)
  n.onclick = () => {
    window.focus()
    location.hash = `#/board/${encodeURIComponent(boardId)}`
    n.close()
  }
}

async function announce(items: Item[]) {
  if (!canNotify() || Notification.permission !== 'granted') return
  const sent = sentToday()
  const fresh = dueNow(items).filter((t) => !sent.has(t.id))
  if (!fresh.length) return
  const late = fresh.filter((t) => daysUntil(t.due!) < 0).length
  const title = fresh.length === 1 ? fresh[0].title : `งานถึงกำหนด ${fresh.length} รายการ`
  const body =
    fresh.length === 1
      ? late
        ? 'เลยกำหนดแล้ว'
        : 'ถึงกำหนดวันนี้'
      : fresh
          .slice(0, 4)
          .map((t) => `• ${t.title}`)
          .join('\n')
  try {
    await show(title, body, fresh[0].boardId)
    localStorage.setItem(SENT_KEY, JSON.stringify({ day: dateKey(), ids: [...sent, ...fresh.map((t) => t.id)] }))
  } catch {
    /* A blocked or failed notification is not worth interrupting the user for. */
  }
}

/**
 * Due-date reminders while the app is open: on start, every hour, and when the tab comes back.
 * Reminders with the app closed need a push server.
 */
export function useDueReminders(items: Item[], ready: boolean) {
  const [on, setOn] = useState(() => canNotify() && Notification.permission === 'granted' && localStorage.getItem(ON_KEY) === '1')

  useEffect(() => {
    if (!on || !ready) return
    announce(items)
    const tick = () => document.visibilityState === 'visible' && announce(items)
    const id = setInterval(tick, HOUR)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [on, ready, items])

  /** Returns false when the browser refused permission. */
  const toggle = useCallback(async () => {
    if (on) {
      localStorage.removeItem(ON_KEY)
      setOn(false)
      return true
    }
    if (!canNotify()) return false
    const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    if (perm !== 'granted') return false
    localStorage.setItem(ON_KEY, '1')
    setOn(true)
    return true
  }, [on])

  return { supported: canNotify(), on, toggle }
}
