const CACHE='stock-manager-cache-v2.3.4.2';
const ROOT=new URL('./',self.location.href).href;
const INDEX=new URL('index.html',ROOT).href;
const VERSION=[2,3,4,2];
async function validPage(response){
  if(!response || !response.ok || !(response.headers.get('content-type')||'').includes('text/html'))return false;
  const match=(await response.clone().text()).match(/Shipping Management · v(\d+(?:\.\d+)+)/);
  if(!match)return false;
  const parts=match[1].split('.').map(Number);
  for(let i=0;i<Math.max(parts.length,VERSION.length);i++){
    const diff=(parts[i]||0)-(VERSION[i]||0);if(diff)return diff>0;
  }return true;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const page=await fetch(INDEX,{cache:'no-store'});
  if(!await validPage(page))throw new Error('Current app shell unavailable');
  const cache=await caches.open(CACHE);
  await cache.put(INDEX,page.clone());await cache.put(ROOT,page);
  await Promise.allSettled(['manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'].map(async path=>{
    const url=new URL(path,ROOT).href;const response=await fetch(url,{cache:'no-store'});if(response.ok)await cache.put(url,response);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('stock-manager-cache-')&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(ROOT))return;
  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(request,{cache:'no-store'});
        if(await validPage(response)){
          const previous=await cache.match(INDEX);
          // Do not replace a newer cached shell with an older network response.
          const version=async r=>(await r.clone().text()).match(/Shipping Management · v(\d+(?:\.\d+)+)/)?.[1].split('.').map(Number)||[];
          const a=await version(response),b=previous?await version(previous):[];
          let older=false;for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]||0)-(b[i]||0);if(d){older=d<0;break;}}
          if(older)return previous;
          try{await cache.put(INDEX,response.clone());}catch(_){}
          return response;
        }
      }catch(_){}
      return await cache.match(INDEX)||new Response('Shipping DMFG: reconnect to load the app.',{status:503,headers:{'Content-Type':'text/plain'}});
    })());return;
  }
  event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(request)||fetch(request);})());
});
