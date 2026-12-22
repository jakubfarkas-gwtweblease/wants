const prefix='wants-'+self.registration.scope+'-';
const cacheName=prefix+'v4.0.1';
const assets=['./','./index.html','./style.css','./icons.js','./marked.js','./app.js','./icon.png','./touch.png','./small.png','./app.webmanifest'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(assets.map(a=>new Request(a,{cache:'reload',redirect:'error'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 u.search='';u.hash='';
 if(!assets.some(a=>new URL(a,self.registration.scope).href===u.href))return;
 event.respondWith((async()=>{const cache=await caches.open(cacheName);return (await cache.match(u.href))||fetch(req)})());
});
