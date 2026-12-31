import { clamp, longitudeScale, rad, type Camera, type Frame, type Mode } from "./camera";
import { globeGPU } from "./globe";
import { tilePlan, visibleExtent, type Layer } from "./tiles";
import { TileCache, loadImage, type Texture, type Patch } from "./texture";

type Context = CanvasRenderingContext2D;
const base = import.meta.env.BASE_URL + "terrain/";

export class Terrain {
  private local = new Map<string, Texture | null>();
  private tiles: TileCache;
  private gpu?: ReturnType<typeof globeGPU>;
  private planet: HTMLCanvasElement;
  private surface?: Context;
  private frame?: ImageData;
  private update: () => void;
  private abort = new AbortController();
  private regionalFailed = false;
  private shown?: { layer: Layer; texture: Texture };

  constructor(planet: HTMLCanvasElement, update: () => void) {
    this.planet = planet;
    this.update = update;
    planet.addEventListener("webglcontextlost", this.lost);
    planet.addEventListener("webglcontextrestored", this.restored);
    this.tiles = new TileCache(update, (t) => this.gpu?.release(t));
    window.addEventListener("online", this.reconnect);
  }
  private reconnect = () => {
    for (const [key, value] of this.local) {
      if (
        !value ||
        (["blue", "blue-small", "world"].includes(key) && value.image.naturalWidth < 4096)
      ) {
        if (value) this.gpu?.release(value);
        this.local.delete(key);
      }
    }
    this.regionalFailed = false;
    this.tiles.online();
  };
  private lost = (e: Event) => {
    e.preventDefault();
    this.update();
  };
  private restored = () => {
    this.gpu = undefined;
    this.update();
  };
  dispose() {
    window.removeEventListener("online", this.reconnect);
    this.abort.abort();
    this.planet.removeEventListener("webglcontextlost", this.lost);
    this.planet.removeEventListener("webglcontextrestored", this.restored);
    this.gpu?.dispose();
    this.tiles.dispose();
  }
  private asset(key: string) {
    if (!this.local.has(key)) {
      // The 45° relief tiles decode to 16 MiB each. Keep at most six and
      // release GPU copies when they leave the local working set.
      if (/^\d-\d$/.test(key)) {
        const tiles = [...this.local.keys()].filter((k) => /^\d-\d$/.test(k));
        if (tiles.length >= 6) {
          const stale = tiles[0];
          const old = this.local.get(stale);
          if (old) this.gpu?.release(old);
          this.local.delete(stale);
        }
      }
      this.local.set(key, null);
      loadImage(base + key + ".webp", this.abort.signal)
        .then((t) => {
          if (this.abort.signal.aborted || !this.local.has(key)) return;
          this.local.set(key, t);
          this.update();
        })
        .catch(() => {
          if (key === "east-asia") {
            this.regionalFailed = true;
            this.update();
          }
        });
    }
    return this.local.get(key);
  }

  private patches(c: Camera, f: Frame, mode: Mode, layer: Layer, moving: boolean) {
    const extent = visibleExtent(c, f, mode);
    const ppd = c.scale * (mode === "globe" ? rad : 1);
    const density = ppd * Math.min(2, devicePixelRatio);
    const need = extent && density >= (mode === "map" ? 14 : 23);
    const list = need ? tilePlan(extent, density, layer) : [];
    return this.tiles.visible(list, layer, moving);
  }

  private localPatches(c: Camera, f: Frame, mode: Mode, moving: boolean) {
    const extent = visibleExtent(c, f, mode);
    if (
      !extent ||
      (mode === "globe" ? c.scale * rad * Math.min(devicePixelRatio, 2) < 18 : c.scale < 12)
    )
      return [];
    // Natural Earth relief is packaged on the same WGS84 z=2 grid as
    // the external imagery. It contains no modern towns or state borders.
    const tiles = tilePlan(extent, 4, "terrain");
    if (tiles.length > 6 || tiles[0]?.z !== 2) return [];
    return tiles.flatMap((tile) => {
      const key = tile.col + "-" + tile.row;
      const texture = moving ? this.local.get(key) : this.asset(key);
      return texture ? [{ tile, texture }] : [];
    });
  }

  drawMap(ctx: Context, f: Frame, c: Camera, moving: boolean, layer: Layer, localOnly = false) {
    if (!this.planet.hidden) this.planet.hidden = true;
    const dx = longitudeScale(c),
      dy = c.scale;
    const x0 = f.x - dx * (180 + c.lon),
      y0 = f.y - dy * (90 - c.lat);
    const satellite = layer === "satellite";
    const world =
      (satellite
        ? this.asset("blue-small")
        : localOnly && dy < 12 && dy * devicePixelRatio > 5
          ? moving
            ? this.local.get("world")
            : this.asset("world")
          : null) ?? this.asset("preview");
    ctx.fillStyle = satellite ? "#0f294e" : "#c3e1ea";
    ctx.fillRect(0, 0, f.width, f.height);
    // The Korean landing view fits inside a single full-resolution Natural
    // Earth raster. Avoid a burst of 50+ third-party requests on startup.
    const regional =
      !satellite &&
      !this.regionalFailed &&
      dy >= 12 &&
      dy <= 55 &&
      dy * Math.min(devicePixelRatio, 2, Math.max(1, 900 / f.width)) <= 65 &&
      c.lon - (f.x - f.width + f.availableWidth) / dx >= 87 &&
      c.lon + (f.width - f.x) / dx <= 155 &&
      c.lat + f.y / dy <= 50 &&
      c.lat - (f.availableHeight - f.y) / dy >= 22;
    const home =
      regional || (!satellite && moving && this.local.has("east-asia"))
        ? this.asset("east-asia")
        : null;
    const patches =
      regional || localOnly
        ? this.tiles.visible([], layer, moving)
        : this.patches(c, f, "map", layer, moving);
    // Retain the locally packaged relief on networks where the tile service fails.
    const offline = !regional && !satellite && (localOnly || (this.tiles.offline && navigator.onLine));
    const relief = offline ? this.localPatches(c, f, "map", moving) : [];
    const first = Math.floor(-x0 / (360 * dx));
    const end = Math.ceil((f.width - x0) / (360 * dx));
    for (let copy = first; copy < end; copy++) {
      const left = x0 + copy * 360 * dx;
      if (world) ctx.drawImage(world.image, left, y0, 360 * dx, 180 * dy);
      if (home) ctx.drawImage(home.image, left + 267 * dx, y0 + 40 * dy, 68 * dx, 28 * dy);
    }
    const pixelRatio = ctx.getTransform().a;
    const snap = (coord: number) => Math.round(coord * pixelRatio) / pixelRatio;
    for (const { tile, texture } of relief.length ? relief.concat(patches) : patches) {
      const x = snap(f.x + (tile.west - c.lon) * dx),
        y = snap(f.y - (tile.north - c.lat) * dy);
      const right = snap(f.x + (tile.west + tile.span - c.lon) * dx),
        bottom = snap(f.y - (tile.north - tile.span - c.lat) * dy);
      ctx.drawImage(texture.image, x, y, right - x, bottom - y);
    }
    ctx.fillStyle = satellite
      ? "rgba(11,38,58,.08)"
      : home && patches.length === 0
        ? "rgba(240,250,249,.29)"
        : "rgba(240,250,249,.40)";
    ctx.fillRect(0, 0, f.width, f.height);
  }

  drawGlobe(
    ctx: Context,
    f: Frame,
    c: Camera,
    moving: boolean,
    layer: Layer,
    grid: boolean,
    localOnly = false,
  ) {
    if (this.gpu === undefined) this.gpu = globeGPU(this.planet);
    const ratio = ctx.getTransform().a;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const large =
      this.gpu &&
      this.gpu.limit >= 8192 &&
      f.width > 850 &&
      c.scale * ratio >= 810 &&
      (memory === undefined || memory >= 6);
    const key = layer === "terrain" ? "world" : large ? "blue" : "blue-small";
    // Keep using the texture already on the GPU. A gesture changes the
    // framebuffer scale, but must never trigger an 8K decode/upload.
    const current =
      (moving && this.shown?.layer === layer ? this.shown.texture : null) ??
      this.asset(key) ??
      (layer === "satellite" ? this.local.get("blue-small") : null) ??
      this.asset("preview");
    const detail = localOnly
      ? this.localPatches(c, f, "globe", moving)
      : this.patches(c, f, "globe", layer, moving);
    if (!current) return false;
    this.shown = { layer, texture: current };
    if (this.gpu?.draw(c, f, ratio, current, detail, moving, grid)) {
      if (this.planet.hidden) this.planet.hidden = false;
      return true;
    }
    this.planet.hidden = true;
    this.softwareGlobe(ctx, f, c, moving, current, detail);
    return false;
  }
  hide() {
    this.planet.hidden = true;
    this.tiles.visible([], "terrain", false);
  }

  // Browsers without WebGL still get the same visible tile set, reprojected
  // in software. Pixel buffers are created only for this fallback.
  private pixels(t: Texture) {
    if (!t.pixels) {
      const { naturalWidth: w, naturalHeight: h } = t.image;
      const raster = document.createElement("canvas");
      raster.width = w;
      raster.height = h;
      const ctx = raster.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(t.image, 0, 0);
      t.pixels = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
    }
    return t.pixels;
  }
  private softwareGlobe(
    ctx: Context,
    f: Frame,
    c: Camera,
    moving: boolean,
    base: Texture,
    detail: Patch[],
  ) {
    const radius = c.scale,
      { x, y, width, height } = f;
    const left = Math.max(0, x - radius),
      top = Math.max(0, y - radius);
    const sw = Math.min(width, x + radius) - left,
      sh = Math.min(height, y + radius) - top;
    const quality = Math.min(devicePixelRatio, 2, Math.sqrt((moving ? 85000 : 3000000) / (sw * sh)));
    const cols = Math.ceil(sw * quality),
      rows = Math.ceil(sh * quality);
    this.surface ??= document.createElement("canvas").getContext("2d")!;
    const output = this.surface;
    if (output.canvas.width !== cols || output.canvas.height !== rows) {
      output.canvas.width = cols;
      output.canvas.height = rows;
    }
    if (!this.frame || this.frame.width !== cols || this.frame.height !== rows)
      this.frame = output.createImageData(cols, rows);
    const frame = this.frame;
    frame.data.fill(0);
    const samples = new Uint32Array(frame.data.buffer),
      data = this.pixels(base);
    const w = base.image.naturalWidth,
      h = base.image.naturalHeight;
    const grid = new Map<number, Uint32Array>();
    const level = detail.at(-1)?.tile.z;
    const n = level ? 2 ** level : 0;
    const size = detail.at(-1)?.texture.image.naturalWidth ?? 256;
    for (const { tile, texture } of detail)
      if (tile.z === level) grid.set(tile.row * 2 * n + tile.col, this.pixels(texture));
    const cosine = Math.cos(c.lat * rad),
      sine = Math.sin(c.lat * rad),
      offset = 1.5 + c.lon / 360;
    for (let j = 0; j < rows; j++) {
      const north = (y - top - ((j + 0.5) * sh) / rows) / radius;
      const limit = 1 - north * north;
      for (let i = 0; i < cols; i++) {
        const east = (left - x + ((i + 0.5) * sw) / cols) / radius;
        const dot = limit - east * east;
        if (dot < 0) continue;
        const front = Math.sqrt(dot);
        const u = (offset + Math.atan2(east, front * cosine - north * sine) / (Math.PI * 2)) % 1;
        const v = 0.5 - Math.asin(clamp(front * sine + north * cosine, -1, 1)) / Math.PI;
        const t = n ? grid.get(Math.floor(v * n) * 2 * n + Math.floor(u * n * 2)) : undefined;
        samples[j * cols + i] = t
          ? t[(Math.floor(v * n * size) % size) * size + (Math.floor(u * n * 2 * size) % size)]
          : data[Math.min(h - 1, Math.floor(v * h)) * w + Math.floor(u * w)];
      }
    }
    output.putImageData(frame, 0, 0);
    ctx.drawImage(output.canvas, left, top, sw, sh);
  }
}
