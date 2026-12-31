// scripts/pwa.ts injects files and a build-specific version.
// Cache Storage is shared across all Pages repositories on this origin.
const root = new URL(self.registration.scope);
const prefix = "world-atlas:" + root.pathname + ":";
const shell = prefix + version;
const recent = shell + ":recent";
const url = (path) => new URL(path, root).href;
const pack = "flags.pack";
const offlineFlags = typeof DecompressionStream === "function";
const assets = offlineFlags ? [...files, pack, "data/atlas.pack"] : [...files, ...sources];
const paths = new Set(assets);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shell);
      // On an update revalidate fixed filenames alongside the hashed JS.
      const policy = self.registration.active ? "reload" : "default";
      await cache.addAll(assets.map((path) => new Request(url(path), { cache: policy })));
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const ids = await caches.keys();
      await Promise.all(
        ids
          .filter((id) => id.startsWith(prefix) && id !== shell && id !== recent)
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

async function readAsset(request, path) {
  const isShell = paths.has(path);
  const cache = await caches.open(isShell ? shell : recent);
  const cached = await cache.match(url(path));
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) {
      const copy = response.clone();
      // Keep optional detail and photos bounded. The app never stores
      // third-party tiles in Cache Storage.
      try {
        await cache.put(url(path), copy);
        if (!isShell) {
          const keys = await cache.keys();
          await Promise.all(keys.slice(0, -28).map((key) => cache.delete(key)));
        }
      } catch {
        /* Quota pressure must not suppress the live response. */
      }
    }
    return response;
  } catch {
    // Missing optional borders fall through to the packaged global vectors.
    if (
      (path.startsWith("terrain/") && path !== "terrain/east-asia.webp") ||
      path.startsWith("photos/")
    ) {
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
    /^history\/-?\d{1,4}\.json$/.test(path) ||
    /^detail\/[A-Z]{3}\.json$|^photos\/[A-Z]{3}\.webp$|^terrain\/(blue|blue-small|world|east-asia|[0-7]-[0-3])\.webp$/.test(
      path,
    )
  )
    event.respondWith(readAsset(r, path));
});
