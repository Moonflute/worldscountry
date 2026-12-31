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
export function longitudeScale(c: Camera) {
  return c.scale * (1 - 0.21 * clamp((c.scale - 4) / 14, 0, 1));
}

export function viewFor(mode: Mode, f: Frame, country?: Country): Camera {
  if (mode === "globe") {
    const [lon, lat] = country?.center ?? [74, 24];
    return { lon, lat, scale: Math.min(f.availableHeight, f.availableWidth) * 0.445 };
  }
  if (!country) return { lon: 4, lat: 0, scale: Math.min(f.width / 342, f.height / 180) };
  const [lon, lat] = country.center;
  // Longitude/latitude span for elongated, dispersed or unusually shaped countries.
  const spans: Record<string, number> = {
    KOR: 18.5,
    JPN: 27,
    PRK: 21,
    CHN: 65,
    RUS: 140,
    CAN: 98,
    USA: 63,
    CHL: 54,
    IDN: 58,
    ARG: 53,
    NOR: 35,
    VNM: 27,
    NZL: 26,
    ITA: 24,
    ATA: 165,
    GBR: 22,
    FRA: 22,
    ESP: 24,
    MYS: 28,
    IND: 48,
    PHL: 30,
    SGP: 2.2,
    VAT: 0.034,
    ISL: 19,
    GRL: 56,
    PER: 31,
    FJI: 12,
  };
  const span = country.period?.locator
    ? country.period.span
    : country.period
      ? clamp(
          country.period.span * 1.5,
          country.period.year <= -1000
            ? 21
            : country.period.links.includes("KOR")
              ? country.period.year >= 1960
                ? 18.5
                : 25
              : 6,
          155,
        )
      : (spans[country.code] ?? clamp(Math.sqrt(country.areaKm2) / 35, 0.28, 85));
  const scale = clamp(
    Math.min(f.availableWidth * 1.23, f.availableHeight) / span,
    minScale(mode, f),
    20000,
  );
  return { lon, lat, scale };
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
