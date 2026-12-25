// network first, cached copy when offline
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
if(u.pathname.startsWith('/img/'))return e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open('ss-v4').then(x=>x.put(e.request,c))}return r})));
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open('ss-v4').then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request)))});
