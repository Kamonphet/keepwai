import type { SupabaseClient } from '@supabase/supabase-js'

/** Morning reminders sent by the server, so they arrive with the app closed. */

const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export const pushSupported = () =>
  !!publicKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function keyBytes(b64url: string) {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4)
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

async function registration() {
  // Only the production build registers the service worker.
  return navigator.serviceWorker.getRegistration()
}

/** Subscribes this device and stores the subscription for the signed-in user. */
export async function enablePush(db: SupabaseClient, userId: string) {
  if (!pushSupported() || Notification.permission !== 'granted') return false
  const reg = await registration()
  if (!reg) return false
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey!) }))
  const json = sub.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false
  const { error } = await db
    .from('push_subscriptions')
    .upsert({ user_id: userId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }, { onConflict: 'user_id,endpoint' })
  return !error
}

export async function disablePush(db: SupabaseClient, userId: string) {
  const reg = pushSupported() ? await registration() : undefined
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await db.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}
