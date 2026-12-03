const prefix = 'drawinglab-shell-' + new URL(self.registration.scope).pathname + '-';
const cacheName = prefix + 'course-1';
const assets = ['./','index.html','demo.html','curriculum.js','course.js','course.css','classic.html','practice.css','spatial-lessons.js','practice.js','styles.css','lessons.js','construction.js','drawing.js','playback.js','studio.js','box-view.js','layout.js','gestures.js','coach.js','learning.js','study-tools.js','perspective-guides.js','phone-layout.js','pose-lab.js','examples/apollo.jpg','manifest.webmanifest','icon-192.png','icon-512.png'];
const urls = new Set(assets.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !urls.has(event.request.url)) return;
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(event.request)) || fetch(event.request)));
});
