/* Offline cache for the Purchasify sandbox (my/shopping-sandbox/). Scope: my/shopping-sandbox/ only.
   Deletes only rg-sbx-shopping- caches. The live shopping cache is left alone.
   Only the app shell is cached; personal data lives in the account (Appwrite, cross-origin, never cached here) and in localStorage. */
var CACHE = "rg-sbx-shopping-v13";
var FILES = ["./", "index.html", "version.js?v=5", "rg-sync-status.js?v=3", "lists.js?v=3", "restore.js?v=1", "app.js?v=59", "manifest.json?v=8", "icon-header.png", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-192.png?v=1", "icon-maskable-512.png?v=1", "../common.css", "../common.js",
  "../../sandbox-shared/rg-install.js?v=2", "../../shared/rg-account.js?v=1", "../../shared/rg-topbar.js?v=6", "../../shared/fonts/heebo.css", "../../shared/rg-site.css", "../../shared/fonts/heebo-hebrew.woff2", "../../shared/fonts/heebo-latin.woff2", "../../shared/fonts/heebo-latin-ext.woff2", "../../shared/rg-bg.js"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("rg-sbx-shopping-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Network first (updates show right away), cache when offline.
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return; // Appwrite API etc.: network only, never cached
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone();
    if (r.ok) caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (m) { return m || (e.request.mode === "navigate" ? caches.match("./") : m); });
  }));
});
