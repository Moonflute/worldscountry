import type { Geometry } from "geojson";
import type { Country } from "../data/catalog.ts";

export type Mode = "map" | "globe";
export type Camera = { lon: number; lat: number; scale: number };
export type Frame = {
  width: number;
  height: number;
  x: number;
  y: number;
  availableWidth: number;
  availableHeight: number;
};
export const rad = Math.PI / 180;
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

// With a country card open, frame the selected country inside the unobstructed map.
export function frame(width: number, height: number, active: boolean): Frame {
  const compact = width <= 740;
  const side =
    active && !compact ? Math.min(360, Math.max(310, width * 0.261)) + (width <= 1024 ? 18 : 28) : 0;
  const bottom = active && compact ? Math.min(252, height * 0.41) : 0;
  return {
    width,
    height,
    availableWidth: width - side,
    availableHeight: height - bottom,
    x: (width + side) / 2,
    y: (height - bottom) / 2 + (compact ? 18 : 0),
  };
}

export function minScale(mode: Mode, f: Frame) {
  if (mode === "globe") return Math.min(f.availableWidth, f.availableHeight) * 0.33;
  return Math.min(f.width / 360, f.height / 180);
}

// A cylindrical equidistant map with a standard parallel near mid-latitudes.
function horizontalScale(scale: number) {
  return scale * (1 - 0.21 * clamp((scale - 4) / 14, 0, 1));
}

export function longitudeScale(c: Camera) {
  return horizontalScale(c.scale);
}

// Leave room to distinguish even the smallest outlines from the 13px pin.
// Fitting a country and manual zoom must agree about the upper limit.
export const maxScale = (mode: Mode) => (mode === "globe" ? 4_000_000 : 80_000);

// Match the north/south scale at the center when changing projections.
// The map uses pixels per degree, the orthographic globe pixels per radian.
export function reproject(camera: Camera, target: Mode, f: Frame): Camera {
  const scale = target === "globe" ? camera.scale / rad : camera.scale * rad;
  return { ...camera, scale: clamp(scale, minScale(target, f), maxScale(target)) };
}

// Invert the map's varying standard parallel only when fitting a selection.
function scaleForLongitude(pixels: number) {
  if (pixels <= 4) return pixels;
  if (pixels >= horizontalScale(18)) return pixels / 0.79;
  let low = 4,
    high = 18;
  for (let i = 0; i < 12; i++) {
    const scale = (low + high) / 2;
    if (horizontalScale(scale) > pixels) high = scale;
    else low = scale;
  }
  return low;
}

// Measure around the actual marker, not the midpoint of a geographic bbox.
// A component touching the local region counts in full, even for long, thin
// countries. Remote possessions should not shrink the mainland to a dot.
function footprint(mode: Mode, country: Country, outline?: Geometry) {
  if (outline?.type !== "Polygon" && outline?.type !== "MultiPolygon") return;
  const polygons = outline.type === "Polygon" ? [outline.coordinates] : outline.coordinates;
  const [lon, lat] = country.center;
  const cos = Math.cos(lat * rad),
    sin = Math.sin(lat * rad);
  const reach = (Math.sqrt(country.areaKm2) * 1.05) / 111;
  let x = 0,
    y = 0;
  for (const [ring] of polygons) {
    if (!ring) continue;
    let dx = 0,
      dy = 0,
      nearby = polygons.length === 1;
    for (const [east, north] of ring) {
      const delta = wrap(east - lon);
      if (!nearby && Math.hypot(delta * cos, north - lat) <= reach) nearby = true;
      if (mode === "map") {
        dx = Math.max(dx, Math.abs(delta));
        dy = Math.max(dy, Math.abs(north - lat));
      } else {
        // Orthographic coordinates on a unit sphere, centered on the marker.
        const c = Math.cos(north * rad);
        dx = Math.max(dx, Math.abs(c * Math.sin(delta * rad)));
        dy = Math.max(dy, Math.abs(cos * Math.sin(north * rad) - sin * c * Math.cos(delta * rad)));
      }
    }
    if (nearby) {
      x = Math.max(x, dx);
      y = Math.max(y, dy);
    }
  }
  if (x && y) return { x, y };
}

export function viewFor(mode: Mode, f: Frame, country?: Country, outline?: Geometry): Camera {
  const short = Math.min(f.availableHeight, f.availableWidth);
  if (!country)
    return mode === "globe"
      ? { lon: 74, lat: 24, scale: short * 0.445 }
      : { lon: 4, lat: 0, scale: Math.min(f.width / 342, f.height / 180) };

  const [lon, lat] = country.center;
  const size = footprint(mode, country, outline);
  let fit: number;
  if (size) {
    const horizontal = (f.availableWidth * (f.availableWidth < 420 ? 0.35 : 0.38)) / size.x;
    const vertical = (f.availableHeight * (f.availableHeight < 400 ? 0.34 : 0.37)) / size.y;
    fit = Math.min(mode === "map" ? scaleForLongitude(horizontal) : horizontal, vertical);
  } else {
    // Historical reading entries can lack a mapped outline in the chosen year.
    const span = clamp(country.period?.span || Math.sqrt(country.areaKm2) / 55, 0.02, 175);
    fit = (short * 0.78) / (mode === "map" ? span : 2 * Math.sin((span * rad) / 2));
  }
  return { lon, lat, scale: clamp(fit, minScale(mode, f), maxScale(mode)) };
}

// Keep the point beneath a wheel or pinch anchored when zooming an
// orthographic globe. Outside the visible disk, zoom towards the center.
export function globeZoom(c: Camera, scale: number, x: number, y: number): Camera {
  const result = { ...c, scale };
  const distance = x * x + y * y;
  if (!distance || distance >= Math.min(c.scale, scale) ** 2) return result;
  const a = c.lat * rad,
    east = x / c.scale,
    north = -y / c.scale;
  const z = Math.sqrt(1 - distance / (c.scale * c.scale));
  const depth = z * Math.cos(a) - north * Math.sin(a);
  if (depth <= 0) return result;
  const sinLat = z * Math.sin(a) + north * Math.cos(a);
  const u = x / scale,
    v = -y / scale,
    front = Math.sqrt(1 - distance / (scale * scale));
  const ratio = sinLat / Math.sqrt(1 - u * u);
  if (Math.abs(ratio) >= 1) return result;
  const lat = Math.asin(ratio) - Math.atan2(v, front);
  const lon = Math.atan2(east, depth) - Math.atan2(u, front * Math.cos(lat) - v * Math.sin(lat));
  return { lon: wrap(c.lon + lon / rad), lat: clamp(lat / rad, -89, 89), scale };
}

export interface RegionView {
  lon: number;
  lat: number;
  width: number;
  height: number;
}
export function viewForRegion(mode: Mode, f: Frame, region: RegionView): Camera {
  const { lon, lat, width, height } = region;
  const span = (degrees: number) =>
    mode === "map" ? degrees : 2 * Math.sin(Math.min(90, degrees / 2) * rad);
  const fit = Math.min((f.width * 0.88) / span(width), (f.height * 0.8) / span(height));
  return { lon, lat, scale: Math.max(minScale(mode, f), fit) };
}
