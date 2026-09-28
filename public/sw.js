const CACHE = "glowcare-patient-v1";
const START_FILES = ["/favicon.ico"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(START_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  // Never cache authenticated portal pages, personal records, or API responses.
  if (new URL(event.request.url).pathname === "/favicon.ico") {
    event.respondWith(caches.match(event.request).then((response) => response ?? fetch(event.request)));
  }
});