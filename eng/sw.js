const C='vocab-v31',A=['./','index.html','manifest.json','data/words.json','data/sentences.json','data/meta.json','data/etymology.json','data/grammar.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A))));
self.addEventListener('fetch',e=>e.respondWith(fetch(e.request).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request))));
