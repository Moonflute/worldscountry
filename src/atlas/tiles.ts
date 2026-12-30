import { clamp, longitudeScale, rad, type Camera, type Frame, type Mode } from "./camera.ts";

export type Layer = "terrain" | "satellite";
export type Tile = {
  key: string;
  col: number;
  row: number;
  z: number;
  west: number;
  north: number;
  span: number;
};
export type Extent = { west: number; east: number; north: number; south: number };

// WGS84 tiles cover a full 360 x 180 degrees. Keep longitudes unwrapped until
// constructing network keys so crossing the date line remains continuous.
export function visibleExtent(c: Camera, f: Frame, mode: Mode): Extent | null {
  if (mode === "map") {
    const dx = longitudeScale(c);
    return {
      west: c.lon - f.x / dx,
      east: c.lon + (f.width - f.x) / dx,
      north: c.lat + f.y / c.scale,
      south: c.lat - (f.height - f.y) / c.scale,
    };
  }
  // Use the bundled NASA mosaic at planetary scale. Request detail only when
  // the visible cap fits on the near hemisphere and excludes the poles.
  const x = Math.max(f.x, f.width - f.x) / c.scale;
  const y = Math.max(f.y, f.height - f.y) / c.scale;
  if (x * x + y * y >= 0.94) return null;
  const a = c.lat * rad;
  const z = Math.sqrt(1 - x * x - y * y);
  const d = z * Math.cos(a) - y * Math.abs(Math.sin(a));
  if (d <= 0) return null;
  const lonRange = Math.atan2(x, d) / rad;
  const mid = Math.sqrt(1 - y * y);
  const latitude = (front: number, up: number) =>
    Math.asin(clamp(front * Math.sin(a) + up * Math.cos(a), -1, 1)) / rad;
  return {
    west: c.lon - lonRange,
    east: c.lon + lonRange,
    north: Math.max(latitude(z, y), latitude(mid, y)),
    south: Math.min(latitude(z, -y), latitude(mid, -y)),
  };
}

export function tilePlan(extent: Extent, pixelsPerDegree: number, layer: Layer, limit = 64) {
  let z = clamp(Math.ceil(Math.log2((pixelsPerDegree * 180) / 256)), 1, 13);
  // Bound simultaneous work and decoded memory even on large Retina displays.
  for (; ; z--) {
    const rows = 2 ** z;
    const span = 180 / rows;
    const x1 = Math.floor((extent.west + 180) / span),
      x2 = Math.ceil((extent.east + 180) / span);
    const y1 = Math.max(0, Math.floor((90 - extent.north) / span)),
      y2 = Math.min(rows, Math.ceil((90 - extent.south) / span));
    if (z > 1 && (x2 - x1) * (y2 - y1) > limit) continue;
    const tiles: Tile[] = [];
    for (let x = x1; x < x2; x++)
      for (let row = y1; row < y2; row++) {
        const col = ((x % (2 * rows)) + 2 * rows) % (2 * rows);
        tiles.push({
          key: [layer, z, row, col].join("/"),
          z,
          col,
          row,
          span,
          west: x * span - 180,
          north: 90 - row * span,
        });
      }
    const center = (x1 + x2 - 1) / 2,
      cy = (y1 + y2 - 1) / 2;
    const distance = (t: Tile) => ((t.west + 180) / span - center) ** 2 + (t.row - cy) ** 2;
    return tiles.sort((a, b) => distance(a) - distance(b));
  }
}

export function tileURL(t: Tile, layer: Layer) {
  const name = layer === "terrain" ? "terrain" : "s2cloudless";
  return (
    "https://tiles.maps.eox.at/wmts/1.0.0/" +
    name +
    "/default/WGS84/" +
    t.z +
    "/" +
    t.row +
    "/" +
    t.col +
    ".jpg"
  );
}

export function parentTile(tile: Tile, layer: Layer, up: number): Tile {
  const z = tile.z - up;
  const ratio = 2 ** up;
  const col = Math.floor(tile.col / ratio),
    row = Math.floor(tile.row / ratio),
    span = tile.span * ratio;
  return {
    key: [layer, z, row, col].join("/"),
    z,
    col,
    row,
    span,
    west: tile.west - (tile.col % ratio) * tile.span,
    north: 90 - row * span,
  };
}
