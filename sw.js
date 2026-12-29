/* Habitat: funciona offline. Rede primeiro para as páginas (pega atualização), cache para o resto. */
const CACHE='habitat-v8-fotos-obra';
const CORE=['./','index.html','obras.html','hab-app.js','painel.js','gestor.js','pptx.js','ocr-nota.js','scanner.js','qualidade.js','qr-extra.js','manifest.webmanifest',
 'icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','icons/logo-64.png',
 'vendor/jsQR.js','vendor/pdf.min.js','vendor/pdf.worker.min.js','vendor/tesseract/tesseract.min.js','vendor/tesseract/worker.min.js',
 'vendor/tesseract/tesseract-core-lstm.wasm.js','vendor/tesseract/tesseract-core-simd-lstm.wasm.js','vendor/tesseract/lang/por.traineddata.gz'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const page=e.request.mode==='navigate'||/\.(html|js)$/.test(u.pathname)&&!u.pathname.includes('/vendor/');
 if(page){e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r})));
});
