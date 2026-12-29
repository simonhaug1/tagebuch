importScripts('./version.js')
const prefix = 'tagwerk:' + self.registration.scope + ':'
const version = prefix + VERSION
const files = ['version.js','index.html','app.js','aspects.js','style.css','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
const urls = files.map(path => new URL(path, self.registration.scope).href)
const startPage = new URL('index.html', self.registration.scope).href
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version)
    await cache.addAll(urls.map(url => new Request(url,{cache:'reload'})))
    // Version 1.0.0 cannot open the update UI from the app root.
    if (VERSION === '1.0.1') await self.skipWaiting()
  })())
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
  const key = url.href === self.registration.scope ? startPage : url.href
  if(urls.includes(key)) event.respondWith(caches.open(version).then(async cache => (await cache.match(key)) || fetch(event.request)))
})
self.addEventListener('message', event => {
  if(event.data==='activate') event.waitUntil(self.skipWaiting())
})

self.addEventListener('notificationclick',event=>{
  event.notification.close()
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window'})
    const app=windows.find(client=>client.url.startsWith(self.registration.scope))
    if(app) return app.focus()
    return self.clients.openWindow(self.registration.scope)
  })())
})
