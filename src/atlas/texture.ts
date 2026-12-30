import { parentTile, tileURL, type Layer, type Tile } from "./tiles";
export type Texture = { image: HTMLImageElement; pixels?: Uint32Array };
export type Patch = { tile: Tile; texture: Texture };

export function loadImage(url: string, signal?: AbortSignal): Promise<Texture> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const abort = () => {
      finish();
      image.src = "";
      reject(new Error("cancelled"));
    };
    const finish = () => {
      signal?.removeEventListener("abort", abort);
      image.onload = null;
      image.onerror = null;
    };
    signal?.addEventListener("abort", abort, { once: true });
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      finish();
      resolve({ image });
    };
    image.onerror = () => {
      finish();
      reject(new Error("tile unavailable"));
    };
    image.src = url;
  });
}

// One queue shared by both projections. Only a settled viewport can request
// tiles. Cached ancestors cover a new zoom level while finer imagery arrives.
export class TileCache {
  private cache = new Map<string, Texture>();
  private failed = new Map<string, number>();
  private pending = new Map<string, AbortController>();
  private queue: Tile[] = [];
  private timer = 0;
  private until = 0;
  private errors = 0;
  get offline() {
    return Date.now() < this.until;
  }
  private layer: Layer = "terrain";
  private disposed = false;
  private update: () => void;
  private release: (texture: Texture) => void;

  constructor(update: () => void, release: (texture: Texture) => void) {
    this.update = update;
    this.release = release;
  }
  private pump() {
    if (this.disposed) return;
    while (this.pending.size < 5 && this.queue.length > 0) {
      const tile = this.queue.shift()!;
      const key = tile.key;
      if (this.pending.has(key) || this.cache.has(key)) continue;
      const request = new AbortController();
      this.pending.set(key, request);
      const timeout = window.setTimeout(() => request.abort("timeout"), 6500);
      loadImage(tileURL(tile, this.layer), request.signal)
        .then((texture) => {
          if (request.signal.aborted || this.disposed) return;
          this.errors = 0;
          this.cache.set(key, texture);
          while (this.cache.size > 96) {
            const oldest = this.cache.keys().next().value!;
            this.release(this.cache.get(oldest)!);
            this.cache.delete(oldest);
          }
        })
        .catch(() => {
          if (!request.signal.aborted || request.signal.reason === "timeout") {
            this.failed.set(key, Date.now() + 60000);
            if (this.failed.size > 128) this.failed.delete(this.failed.keys().next().value!);
            if (++this.errors >= 5) {
              this.until = Date.now() + 60000;
              this.queue = [];
            }
          }
        })
        .finally(() => {
          clearTimeout(timeout);
          this.pending.delete(key);
          if (this.disposed) return;
          this.pump();
          if (!this.timer)
            this.timer = window.setTimeout(() => {
              this.timer = 0;
              this.update();
            }, 90);
        });
    }
  }
  online() {
    this.errors = 0;
    this.until = 0;
    this.failed.clear();
    this.update();
  }
  visible(tiles: Tile[], layer: Layer, moving: boolean) {
    const visible = new Map<string, Patch>();
    if (moving) this.queue = [];
    else {
      this.layer = layer;
      const needed = new Set(tiles.map((t) => t.key));
      for (const [key, request] of this.pending) if (!needed.has(key)) request.abort();
      this.queue = [];
    }
    for (const tile of tiles) {
      for (let up = 0; up <= Math.min(tile.z, 3); up++) {
        const patch = up === 0 ? tile : parentTile(tile, layer, up);
        const texture = this.cache.get(patch.key);
        if (texture) {
          if (!moving) {
            this.cache.delete(patch.key);
            this.cache.set(patch.key, texture);
          }
          visible.set(patch.key + "@" + patch.west, { tile: patch, texture });
          break;
        }
        if (
          up === 0 &&
          !moving &&
          navigator.onLine &&
          Date.now() > this.until &&
          Date.now() > (this.failed.get(tile.key) ?? 0)
        )
          this.queue.push(tile);
      }
    }
    if (!moving) this.pump();
    return [...visible.values()].sort((a, b) => a.tile.z - b.tile.z);
  }
  dispose() {
    this.disposed = true;
    clearTimeout(this.timer);
    this.pending.forEach((controller) => controller.abort());
    this.cache.forEach(this.release);
    this.cache.clear();
  }
}
