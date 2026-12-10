const CACHE_NAME = "svet-dlya-tebya-v3";
const APP_FILES = ["./", "./index.html", "./style.css", "./app.js", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== "GET" || url.pathname.includes("/api/")) return;

  // app.js: всегда сначала сеть, чтобы исправления интерфейса не застревали в старом кэше.
  if (url.pathname.endsWith("/app.js") || url.pathname === "/app.js") {
    event.respondWith(
      fetch(request, { cache: "no-store" }).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then(hit => hit || caches.match("./app.js")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match("./index.html")))
  );
});

self.addEventListener("push", event => {
  let data = { title: "Свет для тебя", body: "Расписание обновилось ❤️" };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (error) {}
  event.waitUntil(self.registration.showNotification(data.title || "Свет для тебя", {
    body: data.body || "Расписание обновилось ❤️",
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    data: { url: "./" }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const client of list) {
      if ("focus" in client) return client.focus();
    }
    return self.clients.openWindow("./");
  }));
});
