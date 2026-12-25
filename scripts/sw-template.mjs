/* global self, caches, __CACHE__, __PATHS__ */
const CACHE=__CACHE__
const PATHS=__PATHS__
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PATHS)))
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const older=(await caches.keys()).filter(key=>key.startsWith('alm-shell-')&&key!==CACHE)
  for(const key of older.slice(0,-1))await caches.delete(key)
  await self.clients.claim()
 })())
})
self.addEventListener('message',event=>{
 if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting())
})
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return
 if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/preview/'))return
 if(PATHS.includes(url.pathname)&&!url.search){
  event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(hit=>hit||fetch(event.request)))
 }else if(url.pathname.startsWith('/assets/')&&!url.search){
  event.respondWith((async()=>{for(const key of (await caches.keys()).filter(k=>k.startsWith('alm-shell-')&&k!==CACHE).reverse()){const hit=await (await caches.open(key)).match(url.pathname);if(hit)return hit}return fetch(event.request)})())
 }else if(event.request.mode==='navigate'&&!url.pathname.split('/').pop().includes('.')){
  event.respondWith(caches.open(CACHE).then(cache=>cache.match('/index.html')).then(hit=>hit||fetch(event.request)))
 }
})
