const CACHE='legends-v082-mobile-10';
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','./index.html','./style.css','./style.css?v=0.8.2','./game.js','./game.js?v=0.8.2','./manifest.json','./icon-192.png','./icon-512.png','./classic-theme.mp3','./sfx-age.wav','./sfx-arrow.wav','./sfx-build.wav','./sfx-cast.wav','./sfx-defeat.wav','./sfx-food.wav','./sfx-gather.wav','./sfx-gold.wav','./sfx-metal.wav','./sfx-order.wav','./sfx-raid.wav','./sfx-recruit.wav','./sfx-select.wav','./sfx-treasure.wav','./sfx-victory.wav','./sfx-wood.wav'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('legends-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Media players can request individual byte ranges, including offline. Serve
// those ranges from the complete precached theme rather than a partial cache.
async function musicResponse(request){
  const cache=await caches.open(CACHE),full=await cache.match('./classic-theme.mp3');
  if(!full)return fetch(request);
  const range=request.headers.get('Range');
  if(!range)return full;
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!match||(!match[1]&&!match[2]))return fetch(request);
  const bytes=await full.arrayBuffer(),size=bytes.byteLength;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(start>=size||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':String(end-start+1)}});
}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
  if(new URL(e.request.url).pathname.endsWith('/classic-theme.mp3'))e.respondWith(musicResponse(e.request));
  else e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(()=>caches.match(e.request)));
});
