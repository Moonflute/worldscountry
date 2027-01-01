import { clamp, longitudeScale, wrap, type Camera, type Frame } from "./camera.ts";
import { visibleExtent } from "./tiles.ts";
import type { MapPreferences } from "./renderer.ts";

// Cache the projected ink, not the terrain or labels. Text still avoids controls
// as the map moves, and arriving imagery cannot invalidate the border layer.
export function flatRegion(c: Camera, f: Frame, ratio: number, moving: boolean) {
  const dx = longitudeScale(c);
  const dy = c.scale;
  // One buffer, bounded even on Retina displays. When a whole axis fits,
  // cache it exactly once, including when panning across the date line.
  // Reduce overscan before compromising the settled device resolution.
  const budget = moving ? 2600000 : 6200000;
  const padding = Math.max(1, Math.sqrt(budget / (f.width * f.height)) / ratio);
  const width = Math.min(f.width * Math.min(1.75, padding), 360 * dx);
  const height = Math.min(f.height * Math.min(1.55, padding), 180 * dy);
  const resolution = Math.min(ratio, Math.sqrt(budget / (width * height)), 4096 / width, 4096 / height);
  const span = Math.min(360, width / dx);
  const rise = Math.min(180, height / dy);
  const lon = span >= 360 - 1e-8 ? 0 : wrap(c.lon + (f.width / 2 - f.x) / dx);
  const lat = clamp(c.lat + (f.y - f.height / 2) / dy, rise / 2 - 90, 90 - rise / 2);
  const extent = {
    west: lon - span / 2,
    east: lon + span / 2,
    north: lat + rise / 2,
    south: lat - rise / 2,
  };
  return {
    lon,
    lat,
    span,
    rise,
    extent,
    scale: dy,
    width: Math.max(1, Math.round(width * resolution)),
    height: Math.max(1, Math.round(height * resolution)),
  };
}

type Region = ReturnType<typeof flatRegion>;

export function covers(region: Region, c: Camera, f: Frame) {
  const e = visibleExtent(c, f, "map")!;
  if (
    Math.min(90, e.north) > region.extent.north + 1e-8 ||
    Math.max(-90, e.south) < region.extent.south - 1e-8
  )
    return false;
  return (
    region.span >= 360 - 1e-8 ||
    Math.abs(wrap((e.west + e.east) / 2 - region.lon)) * 2 + e.east - e.west <= region.span + 1e-8
  );
}

type Style = {
  frame: Frame;
  prefs: MapPreferences;
  active?: string;
  moving: boolean;
  ratio: number;
  revision: number;
};

function reusable(last: Style, next: Style, zoom: number) {
  const a = last.prefs,
    b = next.prefs;
  return (
    last.active === next.active &&
    last.frame.width === next.frame.width &&
    last.frame.height === next.frame.height &&
    a.reader === b.reader &&
    a.playing === b.playing &&
    a.fills === b.fills &&
    a.conquered === b.conquered &&
    a.terrain === b.terrain &&
    a.satellite === b.satellite &&
    a.grid === b.grid &&
    (next.moving
      ? zoom >= 0.72 && zoom <= 1.6
      : !last.moving && zoom === 1 && last.ratio === next.ratio && last.revision === next.revision)
  );
}

export class FlatLayer {
  private buffer = document.createElement("canvas");
  private last?: { region: Region; style: Style };

  invalidate() {
    this.last = undefined;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    c: Camera,
    style: Style,
    paint: (ctx: CanvasRenderingContext2D, region: Region) => void,
  ) {
    const { frame: f, moving, ratio } = style;
    const { last, buffer } = this;
    let region: Region;
    if (last && reusable(last.style, style, c.scale / last.region.scale) && covers(last.region, c, f)) {
      region = last.region;
    } else {
      region = flatRegion(c, f, ratio, moving);
      if (buffer.width !== region.width) buffer.width = region.width;
      if (buffer.height !== region.height) buffer.height = region.height;
      const ink = buffer.getContext("2d")!;
      ink.resetTransform();
      ink.clearRect(0, 0, buffer.width, buffer.height);
      ink.lineJoin = "round";
      ink.scale(buffer.width / region.span, -buffer.height / region.rise);
      ink.translate(-region.extent.west, -region.extent.north);
      paint(ink, region);
      this.last = { region, style };
    }
    const dx = longitudeScale(c);
    const width = dx * region.span;
    const height = c.scale * region.rise;
    const y = f.y + (c.lat - region.lat) * c.scale - height / 2;
    const x = f.x + wrap(region.lon - c.lon) * dx - width / 2;
    // Snap both edges together so adjacent world copies cannot leave a seam.
    const snap = (v: number) => Math.round(v * ratio) / ratio;
    const start = Math.floor((-x - width) / (360 * dx)) + 1;
    const end = Math.ceil((f.width - x) / (360 * dx));
    for (let i = start; i < end; i++) {
      const left = x + i * 360 * dx;
      ctx.drawImage(
        buffer,
        snap(left),
        snap(y),
        snap(left + width) - snap(left),
        snap(y + height) - snap(y),
      );
    }
  }
}
