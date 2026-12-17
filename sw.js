/* =========================================================
   COMMAND CENTER — offline helper ("service worker")
   Keeps a copy of the app's files on the device. When there's
   signal it loads the newest version; with no signal (or a very
   slow one) it opens the saved copy instead.
   Your data isn't stored here; it lives in data.js storage + Supabase.
   ========================================================= */
const VERSION = "20261217d"; // bump with every release (matches ?v= in index.html)
const CACHE = "cc-shell-" + VERSION;
const SHELL = [
  "./", "index.html", "styles.css?v=" + VERSION, "data.js?v=" + VERSION, "plan.js?v=" + VERSION, "sync.js?v=" + VERSION, "ics.js?v=" + VERSION, "app.js?v=" + VERSION,
  "assets/fonts/orbitron-var.woff2", "assets/fonts/rajdhani-500.woff2", "assets/fonts/rajdhani-600.woff2",
  "assets/fonts/rajdhani-700.woff2", "assets/fonts/jetbrainsmono-var.woff2",
  "manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/apple-touch-icon.png", "assets/icons/favicon-32.png",
  "assets/bg/bg-city.jpg", "assets/bg/bg-city-s.jpg", "assets/bg/bg-ops-s.jpg", "assets/bg/bg-lounge-s.jpg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return; // Supabase etc. go straight to the network
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === "navigate" ? "index.html" : req;
    const net = fetch(req.mode === "navigate" ? req.url : req, { cache: "no-cache" }).then((res) => { if (res.ok) cache.put(key, res.clone()); return res; });
    e.waitUntil(net.then(() => {}, () => {})); // let the background refresh finish
    // Wait up to 4 seconds for the network, then fall back to the saved copy
    const slow = new Promise((r) => setTimeout(r, 4000));
    try {
      const res = await Promise.race([net, slow]);
      if (res) return res;
    } catch (err) {}
    const saved = await cache.match(key, { ignoreSearch: true });
    if (saved) return saved;
    return net; // nothing saved yet: keep waiting for the network
  })());
});
