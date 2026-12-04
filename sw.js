const prefix = 'drawinglab-shell-' + new URL(self.registration.scope).pathname + '-';
const cacheName = prefix + 'practice-16-objects';
const assets = ['./','index.html','classic.html','theme.css','practice.css','photo-orbit.js','pose-depth.js','figure-forms.js','observation-forms.js','observation-editor.js','spatial-lessons.js','curriculum.js','practice.js','styles.css','lessons.js','construction.js','drawing.js','playback.js','studio.js','box-view.js','layout.js','gestures.js','coach.js','learning.js','study-tools.js','perspective-guides.js','workspace.js','pose-lab.js','solid-lines.js','paper-reference.js','paper-scene.js','studio-entry.js','examples/apollo.jpg','manifest.webmanifest','icon-192.png','icon-512.png'];
const urls = new Set(assets.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const requests=assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}));
    for (let i=0;i<requests.length;i+=4) await cache.addAll(requests.slice(i,i+4));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url=new URL(event.request.url);
  if(event.request.mode==='navigate'){
    url.search='';
    url.hash='';
  }
  if (!urls.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(url.href)) || fetch(event.request)));
});
