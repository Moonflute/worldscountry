import { feature, neighbors } from "topojson-client";
import riverLines from "../../scripts/history/rivers.json" with { type: "json" };
import { geoArea } from "d3-geo";
import { createCatalog, type CountryDatabase, type Period, type Coordinates } from "./catalog.ts";
import type { AtlasData, Borders } from "./load.ts";

import type { Year } from "./history.ts";
export type HistoryLayer = Borders & {
  year: Year;
  areas?: Record<string, number>;
  entries: Record<
    string,
    Omit<Period, "year"> & { name: string; english: string; center: Coordinates }
  >;
};
// A display-only adapter lets both projections and the search index read a
// historical layer. The present-day database is never used as a facts fallback.
export function historicalAtlas(layer: HistoryLayer, modern: AtlasData): AtlasData {
  const shapes = layer.objects.countries.geometries;
  const adjacent = neighbors(shapes);
  const records: CountryDatabase = {};
  const year = layer.year;
  shapes.forEach((g, i) => {
    const code = String(g.id);
    const { name, english, center, ...metadata } = layer.entries[code];
    const period = { year, ...metadata };
    const aliases = period.links.flatMap((c) => {
      const place = modern.catalog.byCode.get(c);
      return place ? [place.name, place.english, place.code] : [];
    });
    if (name === "소련") aliases.push("소비에트 연방", "Soviet Union");
    if (name === "일제강점기 조선") aliases.push("조선", "Korea");
    if (name === "비잔티움 제국") aliases.push("동로마 제국", "비잔틴 제국");
    records[name] = {
      period,
      code,
      english,
      center,
      aliases,
      capitals: [],
      iso2: "",
      nativeNames: [],
      officialName: english,
      areaKm2: layer.areas?.[code] ?? geoArea(feature(layer, g)) * 6371 ** 2,
      borders: adjacent[i].map((j) => String(shapes[j].id)),
      region: "",
      subregion: "",
      population: null,
      numericCode: null,
      flag: { svg: "", emoji: "" },
      wikidataId: null,
      callingCodes: [],
      domains: [],
      timeZones: [],
      government: { type: "", legislature: null, source: "", asOf: "" },
      geography: { coastlineKm: null, meanElevationM: null },
      economy: { gdp: null, gdpPerCapita: null, growth: null, inflation: null },
      society: { lifeExpectancy: null, fertility: null, urbanPopulation: null, internetUsers: null },
      languages: [],
      currencies: [],
      unMember: false,
      landlocked: false,
    };
  });
  const catalog = createCatalog(records);
  const sites: [string, number, number, number, number][] = [
    ["우루크", 45.64, 31.32, -3000, -2000],
    ["우르", 46.1, 30.96, -3000, -2000],
    ["멤피스", 31.25, 29.85, -3000, -1000],
    ["테베", 32.64, 25.72, -2000, -1000],
    ["하라파", 72.87, 30.63, -3000, -2000],
    ["모헨조다로", 68.14, 27.33, -2000, -2000],
    ["반포 유적", 109.05, 34.28, -3000, -3000],
    ["룽산 유적", 117.53, 36.73, -3000, -2000],
    ["로마", 12.48, 41.9, -500, 400],
    ["콘스탄티노폴리스", 28.98, 41.01, 400, 1279],
    ["한성", 126.98, 37.57, 1500, 1900],
    ["개경", 126.55, 37.97, 1000, 1279],
    ["경성", 126.98, 37.57, 1914, 1920],
    ["서울", 126.98, 37.57, 1945, 1994],
    ["평양", 125.75, 39.04, 1945, 1994],
    ["서라벌", 129.22, 35.84, 100, 800],
    ["사비", 126.91, 36.28, 600, 600],
    ["평양성", 125.75, 39.04, 600, 600],
    ["장안", 108.94, 34.3, -200, -1],
    ["장안", 108.94, 34.3, 800, 800],
    ["대도", 116.4, 39.9, 1279, 1279],
    ["베이징", 116.4, 39.9, 1500, 1914],
    ["에도", 139.75, 35.69, 1650, 1815],
    ["도쿄", 139.75, 35.69, 1871, 1994],
    ["빈", 16.37, 48.21, 1500, 1994],
    ["모스크바", 37.62, 55.75, 1920, 1994],
    ["테노치티틀란", -99.13, 19.435, 1500, 1500],
    ["쿠스코", -71.97, -13.52, 1500, 1500],
    ["바그다드", 44.4, 33.32, 800, 1279],
    ["카이로", 31.24, 30.04, 1000, 1994],
  ];
  const cities = sites
    .filter(([, , , first, last]) => year >= first && year <= last)
    .map(([name, x, y]) => ({ name, point: [x, y] as Coordinates, rank: 1, capital: false }));
  return {
    year,
    catalog,
    overview: layer,
    borders: layer,
    cities,
    rivers:
      year <= -1000
        ? {
            type: "Feature",
            properties: {},
            geometry: { type: "MultiLineString", coordinates: riverLines },
          }
        : undefined,
    countriesByArea: [...catalog.countries].sort((a, b) => b.areaKm2 - a.areaKm2),
  };
}

const snapshots = new Map<Year, AtlasData>();
export async function fetchEra(year: Year, modern: AtlasData, signal: AbortSignal) {
  const cached = snapshots.get(year);
  if (cached) return cached;
  const res = await fetch(import.meta.env.BASE_URL + "history/" + year + ".json", { signal });
  if (!res.ok) throw new Error("Map " + year);
  const data: HistoryLayer = await res.json();
  if (data.year !== year) throw new Error("Wrong historical layer");
  const atlas = historicalAtlas(data, modern);
  if (snapshots.size >= 2) snapshots.delete(snapshots.keys().next().value!);
  snapshots.set(year, atlas);
  return atlas;
}
