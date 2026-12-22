// TriSchach Service Worker
/* eslint-env serviceworker */
// Provides offline support and caching for PWA

const CACHE_VERSION = "v22";
const CACHE_NAME = `trischach-${CACHE_VERSION}`;
const STATIC_CACHE = `trischach-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `trischach-dynamic-${CACHE_VERSION}`;

// Precache list is GENERATED at build time from the real dist/ chunks
// (scripts/copy-assets.mjs + scripts/precache-list.mjs) and injected at the
// placeholder below. A hand-maintained list rotted silently: chunk names
// went missing and absolute root paths 404 under the Pages subpath
// (/trischach/), which makes cache.addAll() reject the whole install.
// All entries are scope-relative ("./…") so they resolve under any
// deployment subpath. The SW script itself is never precached.
const STATIC_ASSETS = [/* __PRECACHE_ASSETS__ */];

const CACHE_STRATEGIES = {
  // Cache first for static assets.
  // NOTE: caches.open() must be awaited INSIDE the strategy — passing the
  // Promise as "cache" (previous bug) makes cache.match throw, which rejects
  // respondWith() and fails every request the SW controls (first load works
  // because no SW controls the page yet; every reload was blank).
  static: async (request) => {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    } catch (e) {
      // Return offline page or error
      return new Response("Offline", { status: 503 });
    }
  },

  // Network first for API/dynamic content
  networkFirst: async (request) => {
    const cache = await caches.open(DYNAMIC_CACHE);
    try {
      const response = await fetch(request);
      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    } catch (e) {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      return new Response("Offline", { status: 503 });
    }
  },
};

// Install event - cache static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => {
        console.log("[SW] Caching static assets");
        return cache.addAll(
          STATIC_ASSETS.map(
            (url) => new Request(url, { credentials: "same-origin" }),
          ),
        );
      })
      .then(() => self.skipWaiting()),
  );
});

// Activate event - clean up our own old caches. CacheStorage is per origin and
// bumblei3.github.io also hosts Schach9x9, Mage Knight and base3, so foreign
// caches must be left alone.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter(
              (name) =>
                name.startsWith("trischach-") &&
                name !== STATIC_CACHE &&
                name !== DYNAMIC_CACHE,
            )
            .map((name) => {
              console.log("[SW] Deleting old cache:", name);
              return caches.delete(name);
            }),
        );
      })
      .then(() => self.clients.claim()),
  );
});

// Fetch event - serve from cache with strategies
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== "GET") return;

  // Skip chrome-extension and other non-http(s) requests
  if (!url.protocol.startsWith("http")) return;

  // Navigations to the scope root ("/trischach/") must fall back to the
  // precached index.html when offline — cache.match(request) alone would
  // miss ("…/trischach/" vs stored "…/trischach/index.html").
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const indexUrl = new URL("./index.html", self.registration.scope).href;
        try {
          const fresh = await fetch(request);
          cache.put(indexUrl, fresh.clone());
          return fresh;
        } catch {
          const cached =
            (await cache.match(indexUrl, { ignoreSearch: true })) ||
            (await cache.match(request, { ignoreSearch: true }));
          return cached || new Response("Offline", { status: 503 });
        }
      })(),
    );
    return;
  }

  // Entries are scope-relative ("./main.js"); compare by path suffix so the
  // subpath prefix ("/trischach/…") does not break the match.
  const isStaticAsset = STATIC_ASSETS.some((asset) => {
    const name = asset.replace(/^\.\//, "");
    return name !== "" && url.pathname.endsWith("/" + name);
  });

  // The AI worker entry must be served from the network, never from the SW
  // cache: a cache-served module Worker fails to initialise reliably
  // (`workerReady` never flips, Auto-Battle freezes). The worker's _imports_
  // get the same pass-through — but ONLY when they actually originate from
  // the worker (clientId → client.type === "worker"). A pathname-based
  // bypass also caught the main thread's static import of ai-core2.js,
  // which offline made the whole module graph fail (blank page).
  const isWorkerEntry =
    /\/ai-worker\.js$/.test(url.pathname) || request.destination === "worker";
  if (isWorkerEntry) {
    event.respondWith(fetch(request));
    return;
  }

  event.respondWith(
    (async () => {
      if (event.clientId) {
        const client = await clients.get(event.clientId).catch(() => undefined);
        if (client?.type === "worker") return fetch(request);
      }

      // Non-precached module scripts pass through to the network directly
      // (dynamic imports outside the precache set are not SW-served).
      if (request.destination === "script" && !isStaticAsset) {
        return fetch(request);
      }

      if (
        isStaticAsset ||
        request.destination === "style" ||
        request.destination === "font"
      ) {
        // Cache first for static assets
        return CACHE_STRATEGIES.static(request);
      }
      // Network first for dynamic content
      return CACHE_STRATEGIES.networkFirst(request);
    })(),
  );
});

// Background sync for offline game saves
self.addEventListener("sync", (event) => {
  if (event.tag === "game-save") {
    event.waitUntil(syncGameSaves());
  }
});

async function syncGameSaves() {
  // In a real implementation, this would sync localStorage game saves to server
  console.log("[SW] Syncing game saves...");
}

// Push notification support (for future multiplayer)
self.addEventListener("push", (event) => {
  if (!event.data) return;

  const data = event.data.json();
  // Scope-relative URLs: absolute root paths 404 under the Pages subpath,
  // and the repo icons are SVG (there never was a .png set).
  const homeUrl = new URL("./", self.registration.scope).href;
  const options = {
    body: data.body,
    icon: "./icons/icon-192.svg",
    badge: "./icons/icon-72.svg",
    vibrate: [200, 100, 200],
    data: data.url ? new URL(data.url, self.registration.scope).href : homeUrl,
    actions: [
      { action: "play", title: "Spielen" },
      { action: "close", title: "Schließen" },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "play") {
    event.waitUntil(clients.openWindow(event.notification.data));
  }
});

console.log("[SW] Service Worker loaded");
