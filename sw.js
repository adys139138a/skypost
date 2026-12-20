const prefix = 'bunny-skypost-'
const current = prefix + '3b6bb47e6a05'
const root = self.registration.scope
const pages = ["./","art/animals.webp","art/sprites.webp","art/portrait.webp","art/worlds.webp","art/sky.webp","art/hero.webp","art/logo.webp","bunny-192.png","bunny-512.png","app.webmanifest","sounds/v0.mp3","sounds/v1.mp3","sounds/v2.mp3","sounds/v3.mp3","sounds/v4.mp3","sounds/v5.mp3","sounds/v6.mp3","sounds/v7.mp3","sounds/v8.mp3","sounds/v9.mp3","sounds/v10.mp3","sounds/v11.mp3","sounds/v12.mp3","sounds/v13.mp3","sounds/key0.mp3","sounds/key1.mp3","sounds/key2.mp3","sounds/key3.mp3"].map(file => new URL(file, root).href)
const home = new URL('index.html',root).href

async function remember(cache, url) {
  const response = await fetch(url, {cache:url===root?'no-cache':'force-cache'})
  if (response.status !== 200 || response.redirected) throw Error('Resource unavailable')
  const isPage = response.headers.get('Content-Type')?.includes('text/html')
  if (url===root ? !isPage || !(await response.clone().text()).includes('<title>云端小邮差</title>') : isPage) {
    throw Error('Unexpected response')
  }
  await cache.put(url,response)
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache = await caches.open(current)
  await remember(cache,root)
  await self.skipWaiting()
})()))
let filling
async function fillCache(){
  const cache = await caches.open(current)
  const queue = pages.slice(1).sort((a,b)=>Number(!a.includes('/sounds/'))-Number(!b.includes('/sounds/')))
  async function preload(){
    while(queue.length){
      const url = queue.shift()
      if(await cache.match(url))continue
      try { await remember(cache,url) } catch { await remember(cache,url).catch(()=>{}) }
    }
  }
  await Promise.all([preload(),preload(),preload()])
}
self.addEventListener('message',event=>{
  if(event.data!=='prefetch')return
  if(!filling)filling=fillCache().finally(()=>{filling=null})
  event.waitUntil(filling)
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const name of await caches.keys()) {
    if(name.startsWith(prefix) && name!==current) await caches.delete(name)
  }
  await self.clients.claim()
})()))
async function mediaPart(response, range){
  const match = /^bytes=(\d+)-(\d*)$/.exec(range)
  if(!match)return response
  const buffer = await response.arrayBuffer()
  const n = buffer.byteLength
  const start = Number(match[1]), last = Math.min(n-1,Number(match[2]||n-1))
  if(start>last)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}})
  return new Response(buffer.slice(start,last+1),{status:206,headers:{
    'Content-Type':response.headers.get('Content-Type')||'audio/mpeg',
    'Content-Range':'bytes '+start+'-'+last+'/'+n,
    'Accept-Ranges':'bytes','Content-Length':String(last-start+1)
  }})
}
async function openGame(request,url){
  const cache = await caches.open(current)
  const cached = await cache.match(url)
  if(!cached)return fetch(request)
  if(url===root){
    if(self.navigator.onLine===false)return cached
    const timeout = new Promise(resolve=>setTimeout(()=>resolve(cached),900))
    const online=fetch(request).then(async res=>{
      if(!res.ok||res.redirected||!res.headers.get('Content-Type')?.includes('text/html'))return cached
      return (await res.clone().text()).includes('<title>云端小邮差</title>')?res:cached
    }).catch(()=>cached)
    return Promise.race([online,timeout])
  }
  const range=request.headers.get('Range')
  return range ? mediaPart(cached,range) : cached
}
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET')return
  const uri=new URL(request.url)
  uri.search=''
  const url=uri.href===home ? root : uri.href
  if(pages.includes(url))event.respondWith(openGame(request,url).catch(()=>fetch(request)))
})
