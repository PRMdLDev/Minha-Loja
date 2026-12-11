const CACHE='minha-loja-v4';
const CORE=['./','./index.html','./css/style.css','./js/config.js','./js/products.js','./js/icons.js','./js/api.js','./js/checkout.js','./js/account.js','./js/app.js','./manifest.webmanifest','./admin.html','./css/admin.css','./js/admin.js','./manifest-admin.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)));self.skipWaiting();});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 if(event.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/exec')) return;
 event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request).then(res=>{
   if(res&&res.status===200&&res.type==='basic'){const copy=res.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));}
   return res;
 }).catch(()=>caches.match('./index.html'))));
});
