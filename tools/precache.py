"""Rebuild the offline shell after changing a shipped asset."""
from pathlib import Path
from hashlib import sha256
import json
root = Path(__file__).resolve().parents[1]
names = ['index.html', 'app.js', 'style.css', 'manifest.webmanifest', 'save.js']
for folder in ['assets', 'game']:
    names.extend(sorted(p.relative_to(root).as_posix() for p in (root/folder).rglob('*') if p.is_file() and p.suffix not in {'.md','.txt'}))
h=sha256()
for name in names:
    h.update(name.encode())
    h.update((root/name).read_bytes())
cache='starfall-seal-'+h.hexdigest()[:16]
template="""const CACHE = __CACHE__;
const FILES = __FILES__;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('starfall-seal-') && k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(self.registration.scope)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(cache => cache.match('./index.html')).then(saved => saved || fetch(event.request)));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(event.request)).then(saved => saved || fetch(event.request)));
});
"""
(root/'sw.js').write_text(template.replace('__CACHE__',json.dumps(cache)).replace('__FILES__',json.dumps(['./'+n for n in names],indent=2)),encoding='utf-8')
print(cache, len(names), 'files')
