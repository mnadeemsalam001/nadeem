import { trySyncAll } from "./js/sync.js";
import { SYNC_TAG } from "./js/app-config.js";

const CACHE_NAME = "naiki-tracker-v31";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/app.js",
  "./js/config.js",
  "./js/scoring.js",
  "./js/virtue.js",
  "./js/db.js",
  "./js/sync.js",
  "./js/app-config.js",
  "./js/whatsapp.js",
  "./js/report.js",
  "./js/chilla.js",
  "./js/quran.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

// cache: "reload" bypasses the browser's HTTP cache (GitHub Pages sends max-age=600).
// Without it, an install right after a deploy can mix fresh and up-to-10-min-stale files
// into one cache - on 2026-12-01 that paired a new scoring.js with an old config.js and
// the app rendered a blank screen until the next version.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

// Lets Chrome/Android retry the sync after the app has been closed.
self.addEventListener("sync", (event) => {
  if (event.tag === SYNC_TAG) {
    event.waitUntil(trySyncAll());
  }
});
