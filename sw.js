const CACHE = "notre-cuisine-v3";

self.addEventListener("install", event => {
event.waitUntil(
caches.open(CACHE).then(cache =>
cache.addAll([
"./",
"./index.html",
"./styles.css",
"./app.js",
"./auth.js",
"./manifest.webmanifest"
])
)
);

self.skipWaiting();
});

self.addEventListener("activate", event => {
event.waitUntil(
caches.keys().then(keys =>
Promise.all(
keys
.filter(key => key !== CACHE)
.map(key => caches.delete(key))
)
)
);

self.clients.claim();
});

self.addEventListener("fetch", event => {
if (event.request.method === "GET") {
event.respondWith(
fetch(event.request).catch(() =>
caches.match(event.request)
)
);
}
});
