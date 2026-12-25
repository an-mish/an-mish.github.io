importScripts('db.js');

const SHELL = 'kopilka-shell-v1';
const FILES = ['./', 'index.html', 'app.js', 'db.js', 'style.css', 'manifest.webmanifest', 'icon.svg',
  'icon-192.png', 'icon-512.png', 'fonts/onest-cyrillic.woff2', 'fonts/onest-latin.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// Caches are shared by all apps on this origin: remove only our own old ones.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('kopilka-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Android "Share" menu: park what was shared in the database, then open the app.
async function receiveShare(req) {
  try {
    const form = await req.formData();
    const files = [];
    for (const f of form.getAll('files')) {
      if (f instanceof File && f.size) files.push({ type: f.type, buf: await f.arrayBuffer() });
    }
    const text = ['title', 'text', 'url'].map(k => form.get(k) || '');
    await KDB.run(['pending'], 'readwrite', g => { g('pending').add({ files, text }); });
    return Response.redirect('./?shared=1', 303);
  } catch {
    return Response.redirect('./?shared=error', 303);
  }
}

// Network first so updates arrive; fall back to cache offline.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/kopilka/share')) {
    e.respondWith(receiveShare(e.request));
    return;
  }
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request)
    .then(res => {
      if (res.ok && !url.search) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
