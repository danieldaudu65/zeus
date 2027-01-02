/*
 * Zeus offline helper.
 * - Money and member data (/api) always comes fresh from the server and is never kept.
 * - Pages come from the internet. With no internet, a simple offline page shows.
 * - Code, fonts and pictures are kept, so the app opens fast on weak data.
 */
const KEEP = 'zeus-files-v1'
const OFFLINE = '/offline.html'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(KEEP).then((c) => c.addAll([OFFLINE, '/icon.svg'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== KEEP).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

async function keptFirst(request) {
  const box = await caches.open(KEEP)
  const kept = await box.match(request)
  if (kept) return kept
  const fresh = await fetch(request)
  if (fresh.ok) {
    await box.put(request, fresh.clone())
    const all = await box.keys()
    // Old versions pile up after updates, so drop the oldest
    if (all.length > 140) await Promise.all(all.filter((r) => r.url.includes('/_next/')).slice(0, 40).map((r) => box.delete(r)))
  }
  return fresh
}

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') e.respondWith(fetch(request).catch(() => caches.match(OFFLINE)))
  else if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/3d/') || url.pathname === '/icon.svg') e.respondWith(keptFirst(request))
})

// Notifications. The server sends { title, body, url }.
self.addEventListener('push', (e) => {
  let message = {}
  try { message = e.data.json() } catch { /* show the plain one below */ }
  e.waitUntil(self.registration.showNotification(message.title || 'Zeus Ajor', {
    body: message.body || 'Open Zeus to see what is new.', icon: '/icon-192.png', badge: '/badge.png', data: { url: message.url || '/app' },
  }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.url || '/app', location.origin).href
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (!open) return self.clients.openWindow(url)
    await open.focus()
    // Older iPhones can't move an open page, so they just come to the front
    try { await open.navigate(url) } catch { /* stays on the same screen */ }
  })())
})
