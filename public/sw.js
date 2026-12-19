/*
 * Keepwai service worker: keeps the app usable offline and receives content
 * shared from other apps (Web Share Target, see manifest.webmanifest).
 *
 * The database below is shared with src/storage/indexedDb.ts. Keep DB_NAME,
 * DB_VERSION and the store list in step with that file.
 */
const CACHE = 'keepwai-v6'
const SHELL = ['/', '/index.html', '/boot.js', '/manifest.webmanifest', '/icons/favicon-64.png', '/icons/icon-192.png']
const DB_NAME = 'keepwai'
const DB_VERSION = 1

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('boards')) db.createObjectStore('boards', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs')
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta')
      if (!db.objectStoreNames.contains('inbox')) db.createObjectStore('inbox', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function receiveShare(request) {
  try {
    const form = await request.formData()
    const text = (name) => {
      const v = form.get(name)
      return typeof v === 'string' ? v.slice(0, 20000) : ''
    }
    const files = form.getAll('files').filter((f) => f instanceof File && f.size > 0)
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: text('title'),
      text: text('text'),
      url: text('url'),
      files,
      createdAt: Date.now(),
    }
    const db = await openDb()
    await new Promise((resolve, reject) => {
      const t = db.transaction('inbox', 'readwrite')
      t.objectStore('inbox').put(entry)
      t.oncomplete = resolve
      t.onerror = () => reject(t.error)
      t.onabort = () => reject(t.error)
    })
    db.close()
  } catch {
    // The app opens anyway; with nothing in the inbox it simply shows home.
  }
  return Response.redirect('/#/share', 303)
}

/** Hashed build assets never change, so the cached copy is always right. */
async function cacheFirst(request) {
  const hit = await caches.match(request)
  if (hit) return hit
  const res = await fetch(request)
  // A missing file comes back as the SPA's index.html; never keep that under an asset URL.
  const isHtml = (res.headers.get('content-type') || '').includes('text/html')
  if ((res.ok && !isHtml) || res.type === 'opaque') {
    const c = await caches.open(CACHE)
    c.put(request, res.clone())
  }
  return res
}

/** Pages try the network first so a new version shows up, then fall back offline. */
async function networkFirst(request) {
  try {
    const res = await fetch(request)
    const c = await caches.open(CACHE)
    c.put('/index.html', res.clone())
    return res
  } catch {
    return (await caches.match('/index.html')) || (await caches.match('/')) || Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (request.method === 'POST' && url.origin === self.location.origin && url.pathname === '/share') {
    event.respondWith(receiveShare(request))
    return
  }
  if (request.method !== 'GET') return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request))
    return
  }

  const sameOrigin = url.origin === self.location.origin
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'
  if ((sameOrigin && (/^\/(assets|images|icons|ocr|mascot|docs)\//.test(url.pathname) || url.pathname === '/boot.js')) || isFont) {
    event.respondWith(cacheFirst(request))
  }
})

/** Morning reminder pushed by the server (supabase/functions/send-due-reminders). */
self.addEventListener('push', (event) => {
  let msg = {}
  try {
    msg = event.data ? event.data.json() : {}
  } catch {
    msg = { body: event.data ? event.data.text() : '' }
  }
  const title = typeof msg.title === 'string' && msg.title ? msg.title.slice(0, 120) : 'Keepwai'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof msg.body === 'string' ? msg.body.slice(0, 400) : '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'keepwai-due',
      data: { url: typeof msg.url === 'string' ? msg.url : '/' },
    }),
  )
})

/** A due-date reminder opens (or focuses) the app on the task's board. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const raw = (event.notification.data && event.notification.data.url) || '/'
  // Only ever open a page of this app.
  const target = new URL(/^\/(?!\/)/.test(raw) ? raw : '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin)
      if (open) return open.navigate(target).then((c) => (c || open).focus())
      return self.clients.openWindow(target)
    }),
  )
})
