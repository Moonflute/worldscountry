import { clamp, longitudeScale, rad, type Camera, type Frame } from "./camera";

type Context = CanvasRenderingContext2D;

function canvas(width: number, height: number) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  return surface.getContext("2d")!;
}

// Low resolution worldwide texture plus local high resolution tiles on demand.
export class Terrain {
  private world: HTMLImageElement;
  private tiles = new Map<string, HTMLImageElement>();
  private pixels?: Uint32Array;
  private globeSurface = canvas(1, 1);
  private repaint: () => void;

  constructor(repaint: () => void) {
    this.repaint = repaint;
    this.world = this.load("world");
  }

  private load(name: string) {
    const image = new Image();
    image.decoding = "async";
    image.onload = this.repaint;
    image.src = import.meta.env.BASE_URL + "terrain/" + name + ".webp";
    return image;
  }

  drawMap(ctx: Context, f: Frame, c: Camera, moving: boolean) {
    const dx = longitudeScale(c),
      dy = c.scale;
    const x0 = f.x - dx * (180 + c.lon),
      y0 = f.y - dy * (90 - c.lat);
    ctx.fillStyle = "#c3e1ea";
    ctx.fillRect(0, 0, f.width, f.height);
    if (!this.world.naturalWidth) return;
    for (const copy of [-1, 0, 1]) {
      const left = x0 + copy * 360 * dx;
      if (left >= f.width || left + 360 * dx <= 0) continue;
      ctx.drawImage(this.world, left, y0, 360 * dx, 180 * dy);
      if (c.scale < 10) continue;
      for (let row = 0; row < 4; row++) {
        const y = y0 + row * 45 * dy;
        if (y >= f.height || y + 45 * dy <= 0) continue;
        for (let col = 0; col < 8; col++) {
          const x = left + col * 45 * dx;
          if (x >= f.width || x + 45 * dx <= 0) continue;
          const key = col + "-" + row;
          if (!moving && !this.tiles.has(key)) {
            if (this.tiles.size >= 12) this.tiles.delete(this.tiles.keys().next().value!);
            this.tiles.set(key, this.load(key));
          }
          const tile = this.tiles.get(key);
          if (tile?.naturalWidth) ctx.drawImage(tile, x, y, 45 * dx + 0.25, 45 * dy + 0.25);
        }
      }
    }
    ctx.fillStyle = "rgba(243,252,248,0.48)";
    ctx.fillRect(0, 0, f.width, f.height);
  }

  // Inverse orthographic sampling. For each visible point on the unit sphere
  // rotate its normal into Earth coordinates to look up longitude and latitude.
  drawGlobe(ctx: Context, f: Frame, c: Camera, moving: boolean) {
    const { x, y, width, height } = f;
    const radius = c.scale;
    ctx.save();
    ctx.fillStyle = "#a7d6e1";
    ctx.shadowBlur = 28;
    ctx.shadowColor = "#76ccf588";
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.clip();
    ctx.shadowBlur = 0;
    if (this.world.naturalWidth) {
      const { naturalWidth: w, naturalHeight: h } = this.world;
      if (!this.pixels) {
        const raster = canvas(w, h);
        raster.drawImage(this.world, 0, 0);
        this.pixels = new Uint32Array(raster.getImageData(0, 0, w, h).data.buffer);
      }
      const left = Math.max(0, x - radius);
      const top = Math.max(0, y - radius);
      const sw = Math.min(width, x + radius) - left;
      const sh = Math.min(height, y + radius) - top;
      const quality = Math.min(
        window.devicePixelRatio,
        1.6,
        Math.sqrt((moving ? 130000 : 1600000) / (sw * sh)),
      );
      const cols = Math.ceil(sw * quality),
        rows = Math.ceil(sh * quality);
      const output = this.globeSurface;
      if (output.canvas.width !== cols || output.canvas.height !== rows) {
        output.canvas.width = cols;
        output.canvas.height = rows;
      }
      const frame = output.createImageData(cols, rows);
      const samples = new Uint32Array(frame.data.buffer);
      const cosine = Math.cos(c.lat * rad),
        sine = Math.sin(c.lat * rad);
      const offset = w * (1.5 + c.lon / 360);
      for (let j = 0; j < rows; j++) {
        const north = (y - top - ((j + 0.5) * sh) / rows) / radius;
        const limit = 1 - north * north;
        for (let i = 0; i < cols; i++) {
          const east = (left - x + ((i + 0.5) * sw) / cols) / radius;
          const dot = limit - east * east;
          if (dot < 0) continue;
          const front = Math.sqrt(dot);
          const lng = Math.atan2(east, front * cosine - north * sine);
          const lat = Math.asin(clamp(front * sine + north * cosine, -1, 1));
          const u = Math.floor(offset + (lng * w) / (Math.PI * 2)) % w;
          const v = Math.min(h - 1, Math.floor(h * (0.5 - lat / Math.PI)));
          samples[j * cols + i] = this.pixels[v * w + u];
        }
      }
      output.putImageData(frame, 0, 0);
      ctx.drawImage(output.canvas, left, top, sw, sh);
      ctx.fillStyle = "rgba(233,252,250,.21)";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }
}
