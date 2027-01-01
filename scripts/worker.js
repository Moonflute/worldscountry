// scripts/pwa.ts injects files and a build-specific version.
// Cache Storage is shared across all Pages repositories on this origin.
const root = new URL(self.registration.scope);
const prefix = "world-atlas:" + root.pathname + ":";
const shell = prefix + version;
const recent = shell + ":recent";
const maps = shell + ":maps";
const url = (path) => new URL(path, root).href;
const pack = "flags.pack";
const offlineFlags = typeof DecompressionStream === "function";
const assets = offlineFlags ? [...files, pack, "data/atlas.pack"] : [...files, ...sources];
const paths = new Set(assets);

// Early releases have no update prompt. They continue to serve their own
// index.html even on reload while any tab is open. The first release with
// the prompt also introduced history/places.json in the offline shell.
async function hasLegacyShell() {
  for (const id of await caches.keys()) {
    if (!id.startsWith(prefix) || id === shell || id.slice(prefix.length).includes(":")) continue;
    const old = await caches.open(id);
    if ((await old.match(url("index.html"))) && !(await old.match(url("history/places.json"))))
      return true;
  }
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      // On an update revalidate fixed filenames alongside the hashed JS.
      const policy = self.registration.active ? "reload" : "default";
      await cache.addAll(assets.map((path) => new Request(url(path), { cache: policy })));
      // Only migrate clients without the prompt. No open page is reloaded.
      if (self.registration.active && (await hasLegacyShell())) await self.skipWaiting();
    })(),
  );
});
self.addEventListener("message", (event) => {
  // A new release should never reset a quiz or interrupt map interaction.
  if (event.data === "apply-update") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const ids = await caches.keys();
      await Promise.all(
        ids
          .filter((id) => id.startsWith(prefix) && id !== shell && id !== recent && id !== maps)
          .map((id) => caches.delete(id)),
      );
      await self.clients.claim();
    })(),
  );
});

let unpacked;
async function flags() {
  const cache = await caches.open(shell);
  const response = await cache.match(url(pack));
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).json();
}
async function readFlag(request, path) {
  try {
    const svg = (await (unpacked ??= flags()))[path];
    if (svg)
      return new Response(svg, {
        headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-cache" },
      });
  } catch {
    unpacked = undefined;
  }
  return fetch(request);
}

async function save(cache, path, response, limit) {
  try {
    await cache.put(url(path), response);
    if (limit) {
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, -limit).map((key) => cache.delete(key)));
    }
  } catch {
    /* Quota pressure must not suppress the live response. */
  }
}

async function readAsset(event, path) {
  const isShell = paths.has(path);
  const history = !isShell && path.startsWith("history/");
  let cache;
  try {
    cache = await caches.open(isShell ? shell : history ? maps : recent);
    const cached = await cache.match(url(path));
    if (cached) return cached;
  } catch {
    // If the browser cannot read Cache Storage we can still go online.
  }
  try {
    const response = await fetch(event.request, history ? { cache: "no-cache" } : undefined);
    if (cache && response.status === 200) {
      // Stream bytes to the renderer while writing to disk. Terrain pans
      // should never evict every recent historical map.
      event.waitUntil(save(cache, path, response.clone(), isShell ? 0 : history ? 12 : 28));
    }
    return response;
  } catch {
    // Missing optional borders fall through to the packaged global vectors.
    if (/^terrain\/(blue|blue-small|world)\.webp$/.test(path) || path.startsWith("photos/")) {
      const base = await caches.open(shell);
      const preview = await base.match(url("terrain/preview.webp"));
      if (preview) return preview;
    }
    return new Response("", { status: 503 });
  }
}
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== root.origin ||
    !u.pathname.startsWith(root.pathname) ||
    r.headers.has("Range")
  )
    return;
  const path = u.pathname.slice(root.pathname.length) || "index.html";
  if (offlineFlags && /^flags\/[a-z]{2}\.svg$/.test(path)) event.respondWith(readFlag(r, path));
  else if (
    paths.has(path) ||
    /^history\/(?:borders\/)?-?\d{1,4}\.json$/.test(path) ||
    /^detail\/[A-Z]{3}\.json$|^photos\/[A-Z]{3}\.webp$|^terrain\/(blue|blue-small|world|east-asia|[0-7]-[0-3])\.webp$/.test(
      path,
    )
  )
    event.respondWith(readAsset(event, path));
});
