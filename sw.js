const CACHE = "starfall-seal-40c88f00485cd2ac";
const FILES = [
  "./index.html",
  "./app.js",
  "./style.css",
  "./manifest.webmanifest",
  "./save.js",
  "./assets/apple-touch.png",
  "./assets/favicon.png",
  "./assets/fire.png",
  "./assets/frost.png",
  "./assets/fx.js",
  "./assets/guardian-0.webp",
  "./assets/guardian-1.webp",
  "./assets/guardian-2.webp",
  "./assets/guardian-3.webp",
  "./assets/guardian-4.webp",
  "./assets/guardian-5.webp",
  "./assets/guardians.png",
  "./assets/hit.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/kingdom.webp",
  "./assets/knight.webp",
  "./assets/mage.webp",
  "./assets/mark.png",
  "./assets/neodgm.woff2",
  "./assets/share.jpg",
  "./assets/slash.png",
  "./game/art.js",
  "./game/audio.js",
  "./game/chapters.js",
  "./game/engine.js",
  "./game/expedition-board.js",
  "./game/expeditions-lore.js",
  "./game/expeditions.js",
  "./game/field.js",
  "./game/game.css",
  "./game/landmarks.js",
  "./game/main.js",
  "./game/scene.js",
  "./game/story-puzzles.js",
  "./game/story.css",
  "./game/story.js",
  "./game/talents.js",
  "./game/world.js"
];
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
