import type { Coordinates } from "./catalog.ts";
import type { RegionView } from "../atlas/camera.ts";
export type Site = [
  from: number,
  to: number,
  lon: number,
  lat: number,
  label: string,
  aliases?: string[],
];
// Two opposing coalitions can have changing membership throughout a war.
// Each member and each location has its own inclusive window.
export type Participant = [name: string, joined?: number, left?: number];
export interface War {
  id: string;
  title: string;
  from: number;
  to: number;
  a: Participant[];
  b: Participant[];
  body: string;
  sources: string[];
  sites: Site[];
}
export const sidesAt = (war: War, year: number) =>
  [war.a, war.b].map((side) =>
    side
      .filter(([, joined = war.from, left = war.to]) => year >= joined && year <= left)
      .map(([name]) => name)
      .join(" · "),
  );
export const sitesAt = (war: War, year: number) =>
  war.sites.flatMap(([first, last, x, y, label]) =>
    year >= first && year <= last ? [{ point: [x, y] as Coordinates, label, war }] : [],
  );
export type WarSite = ReturnType<typeof sitesAt>[number];

// On a global war a single battlefront can be on the far side of a globe.
// Frame the first theatre unless a specific location has been requested.
export function warRegion(sites: WarSite[], selected?: WarSite): RegionView | undefined {
  if (!sites.length) return;
  const [lon, lat] = (selected ?? sites[0]).point;
  if (selected) return { lon, lat, width: 4.2, height: 3.6 };
  if (sites.length === 1) return { lon, lat, width: 12, height: 10 };
  const nearby = sites.filter(({ point: [x, y] }) => Math.abs(x - lon) < 65 && Math.abs(y - lat) < 60);
  const xs = nearby.map((s) => s.point[0]);
  const ys = nearby.map((s) => s.point[1]);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.max(...ys),
    bottom = Math.min(...ys);
  return {
    lon: (left + right) / 2,
    lat: (top + bottom) / 2,
    width: Math.max(6, (right - left) * 1.35 + 2),
    height: Math.max(6, (top - bottom) * 1.4 + 2),
  };
}
