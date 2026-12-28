importScripts('./version.js')
const prefix = 'tagwerk:' + self.registration.scope + ':'
const version = prefix + VERSION
const files = ['version.js','index.html','app.js','aspects.js','style.css','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
const urls = files.map(path => new URL(path, self.registration.scope).href)
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(urls.map(url => new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== version) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  if(event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.search = ''
  const key = url.href === self.registration.scope ? urls[0] : url.href
  if(urls.includes(key)) event.respondWith(caches.open(version).then(async cache => (await cache.match(key)) || fetch(event.request)))
})
self.addEventListener('message', event => {
  if(event.data==='activate') event.waitUntil(self.skipWaiting())
})
