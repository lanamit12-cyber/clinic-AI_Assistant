// Retire the old app worker; installation does not require offline caching.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  try {
    await caches.delete("glowcare-patient-v1");
    await self.clients.claim();
  } finally {
    await self.registration.unregister();
  }
})()));