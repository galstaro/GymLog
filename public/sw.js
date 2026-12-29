// The version and file list are filled in by vite.config.js at build time.
const VERSION = 'dev'
const CACHE_NAME = `gymlog-${VERSION}`
const NAVIGATION_PATIENCE = 3000

// Everything needed to open the app without signal
const APP_SHELL = ['/', '/manifest.json', /* build files */]

self.addEventListener('install', event => {
  // 'reload' skips the browser's own cache, so '/' always matches this version's files
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' }))))
  )
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('gymlog-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)

  // Only this site's own files. Supabase answers are kept by the app (src/lib/offline.js).
  if (url.origin !== self.location.origin || request.method !== 'GET') return

  // Pages: the latest from the network, or the saved app when that fails or drags on
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const network = fetch(request)
      network.catch(() => {})
      const slow = new Promise(resolve => setTimeout(resolve, NAVIGATION_PATIENCE))
      const first = await Promise.race([network.catch(() => null), slow])
      if (first) return first
      return (await caches.match('/')) || network
    })())
    return
  }

  // Cache-first for static assets
  if (url.pathname.match(/\.(js|css|svg|png|ico|woff2?)$/)) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(response => {
          // A missing file comes back as the app's page; don't save that as a script
          if (response.ok && !response.headers.get('Content-Type')?.includes('text/html')) {
            const clone = response.clone()
            caches.open(CACHE_NAME).then(cache => cache.put(request, clone))
          }
          return response
        })
      })
    )
    return
  }
})
