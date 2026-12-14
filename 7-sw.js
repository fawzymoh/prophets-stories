/* قصص الأنبياء — service worker: قشرة التطبيق + الحلقات المحمّلة */
const SHELL = "pp-shell-v1";
const AUDIO = "prophets-audio-v1";
const SHELL_FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon.svg"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map(f => c.add(new Request(f, {cache: "reload"})).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SHELL && k !== AUDIO).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

const isAudio = url => /(^|\.)elsharawy\.com$/.test(url.hostname) && /\.mp3$/i.test(url.pathname);

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // صفحات التطبيق: الشبكة أولاً ثم الكاش (يعمل دون اتصال)
  if (url.origin === location.origin) {
    if (req.mode === "navigate") {
      e.respondWith((async () => {
        try {
          const fresh = await fetch(req);
          const c = await caches.open(SHELL);
          c.put("./index.html", fresh.clone());
          return fresh;
        } catch (err) {
          return (await caches.match("./index.html")) || (await caches.match("./")) || Response.error();
        }
      })());
      return;
    }
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      try { return await fetch(req); } catch (err) { return Response.error(); }
    })());
    return;
  }

  // الحلقات: من الكاش إن كانت محمّلة، وإلا من الشبكة كما هي
  if (isAudio(url)) {
    e.respondWith((async () => {
      const c = await caches.open(AUDIO);
      const hit = await c.match(req.url, {ignoreVary: true});
      if (hit) return hit;
      return fetch(req);
    })());
  }
});

self.addEventListener("message", e => {
  if (e.data && e.data.type === "ping") e.source && e.source.postMessage({type: "pong"});
});
