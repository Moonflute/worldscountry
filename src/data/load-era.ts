import { openBook, type BorderBook } from "./frontiers.ts";
import { feature, neighbors } from "topojson-client";
import worldlinks from "../../scripts/history/worldlinks.json" with { type: "json" };
import riverLines from "../../scripts/history/rivers.json" with { type: "json" };
import { geoArea } from "d3-geo";
import { createCatalog, type CountryDatabase, type Period, type Coordinates } from "./catalog.ts";
import type { AtlasData, Borders } from "./load.ts";

import { referenceFor, type Year } from "./history.ts";
import { keywordsFor } from "./aliases.ts";
import { regionalPaths } from "./regions.ts";
import { activeWars, changesFor } from "./chronicle.ts";
export type HistoryLayer = Borders & {
  year: Year;
  start?: number;
  areas?: Record<string, number>;
  entries: Record<
    string,
    Omit<Period, "year"> & { name: string; english: string; center: Coordinates }
  >;
};
const sites: [string, number, number, number, number][] = [
  ["우루크", 45.64, 31.32, -3000, -1600],
  ["우르", 46.1, 30.96, -3000, -1600],
  ["바빌론", 44.42, 32.54, -1900, -200],
  ["멤피스", 31.25, 29.85, -3000, -525],
  ["테베", 32.64, 25.72, -2100, -525],
  ["메로에", 33.75, 16.94, -300, 350],
  ["하라파", 72.87, 30.63, -3000, -1900],
  ["모헨조다로", 68.14, 27.33, -2600, -1900],
  ["반포 유적", 109.05, 34.28, -3000, -2900],
  ["룽산 유적", 117.53, 36.73, -3000, -1900],
  ["아테네", 23.73, 37.97, -800, 600],
  ["페르세폴리스", 52.89, 29.94, -515, -330],
  ["파탈리푸트라", 85.14, 25.61, -400, 550],
  ["알렉산드리아", 29.91, 31.2, -331, 650],
  ["카르타고", 10.32, 36.86, -800, -146],
  ["로마", 12.48, 41.9, -600, 2100],
  ["콘스탄티노폴리스", 28.98, 41.01, 330, 1452],
  ["이스탄불", 28.98, 41.01, 1453, 2100],
  ["국내성", 126.18, 41.12, 3, 426],
  ["한성", 127.12, 37.53, 1, 474],
  ["웅진", 127.13, 36.47, 475, 537],
  ["한성", 126.98, 37.57, 1394, 1398],
  ["한성", 126.98, 37.57, 1405, 1909],
  ["개경", 126.55, 37.97, 919, 1231],
  ["강도", 126.48, 37.74, 1232, 1269],
  ["개경", 126.55, 37.97, 1270, 1393],
  ["개경", 126.55, 37.97, 1399, 1404],
  ["경성", 126.98, 37.57, 1910, 1944],
  ["서울", 126.98, 37.57, 1945, 2100],
  ["평양", 125.75, 39.04, 1945, 2100],
  ["서라벌", 129.22, 35.84, 100, 935],
  ["사비", 126.91, 36.28, 538, 660],
  ["평양성", 125.75, 39.04, 427, 668],
  ["함양", 108.71, 34.33, -350, -207],
  ["장안", 108.94, 34.3, -202, 8],
  ["장안", 108.94, 34.3, 581, 907],
  ["뤄양", 112.45, 34.62, 25, 311],
  ["청두", 104.06, 30.57, 214, 263],
  ["건업", 118.8, 32.04, 212, 312],
  ["건강", 118.8, 32.04, 313, 589],
  ["카이펑", 114.35, 34.79, 960, 1126],
  ["임안", 120.16, 30.25, 1129, 1276],
  ["대도", 116.4, 39.9, 1272, 1367],
  ["베이징", 116.4, 39.9, 1403, 1927],
  ["베이징", 116.4, 39.9, 1949, 2100],
  ["헤이안쿄", 135.75, 35, 794, 1185],
  ["교토", 135.75, 35, 1186, 2100],
  ["가마쿠라", 139.55, 35.32, 1185, 1333],
  ["에도", 139.75, 35.69, 1603, 1867],
  ["도쿄", 139.75, 35.69, 1868, 2100],
  ["빈", 16.37, 48.21, 1500, 2100],
  ["모스크바", 37.62, 55.75, 1263, 2100],
  ["상트페테르부르크", 30.31, 59.94, 1703, 1913],
  ["페트로그라드", 30.31, 59.94, 1914, 1923],
  ["레닌그라드", 30.31, 59.94, 1924, 1990],
  ["상트페테르부르크", 30.31, 59.94, 1991, 2100],
  ["파리", 2.35, 48.86, 508, 2100],
  ["런던", -0.13, 51.5, 900, 2100],
  ["마드리드", -3.7, 40.42, 1561, 2100],
  ["리스본", -9.14, 38.72, 1147, 2100],
  ["베를린", 13.4, 52.52, 1451, 2100],
  ["바르샤바", 21.01, 52.23, 1596, 2100],
  ["필라델피아", -75.16, 39.95, 1682, 1800],
  ["워싱턴 D.C.", -77.04, 38.9, 1800, 2100],
  ["오타와", -75.7, 45.42, 1857, 2100],
  ["티칼", -89.62, 17.22, 200, 900],
  ["테노치티틀란", -99.13, 19.435, 1325, 1521],
  ["멕시코시티", -99.13, 19.435, 1522, 2100],
  ["쿠스코", -71.97, -13.52, 1200, 1572],
  ["리마", -77.03, -12.05, 1535, 2100],
  ["부에노스아이레스", -58.38, -34.6, 1580, 2100],
  ["리우데자네이루", -43.2, -22.9, 1763, 1959],
  ["브라질리아", -47.88, -15.8, 1960, 2100],
  ["포토시", -65.75, -19.59, 1545, 1825],
  ["다마스쿠스", 36.3, 33.51, 636, 750],
  ["바그다드", 44.4, 33.32, 762, 1258],
  ["카이로", 31.24, 30.04, 969, 2100],
  ["페스", -4.98, 34.03, 809, 1911],
  ["라바트", -6.83, 34.02, 1912, 2100],
  ["아디스아바바", 38.75, 9.03, 1886, 2100],
  ["나이로비", 36.82, -1.29, 1899, 2100],
  ["케이프타운", 18.42, -33.93, 1652, 2100],
  ["아크라", -0.2, 5.56, 1877, 2100],
  ["팀북투", -3.01, 16.77, 1200, 1700],
  ["그레이트 짐바브웨", 30.93, -20.27, 1100, 1450],
  ["킬와", 39.52, -8.96, 1000, 1500],
  ["앙코르", 103.87, 13.41, 889, 1431],
  ["말라카", 102.25, 2.19, 1400, 1641],
  ["델리", 77.22, 28.66, 1206, 2100],
  ["아그라", 78.01, 27.18, 1526, 1648],
  ["테헤란", 51.4, 35.69, 1786, 2100],
  ["사마르칸트", 66.97, 39.65, 750, 1850],
  ["울란바토르", 106.92, 47.92, 1924, 2100],
  ["방콕", 100.5, 13.75, 1782, 2100],
  ["하노이", 105.85, 21.03, 1831, 2100],
  ["난마돌", 158.34, 6.84, 1200, 1600],
  ["호놀룰루", -157.86, 21.31, 1845, 2100],
  ["시드니", 151.21, -33.87, 1788, 2100],
  ["웰링턴", 174.78, -41.29, 1865, 2100],
];

// A display-only adapter lets both projections and the search index read a
// historical layer. The present-day database is never used as a facts fallback.
function indexLayer(layer: HistoryLayer) {
  const byPlace = regionalPaths(layer.year, layer.entries);
  // Prefer the actual selected-year footprint to an old reading path
  // that no longer has a corresponding territory.
  if (layer.start) {
    for (const [iso, path] of byPlace)
      byPlace.set(
        iso,
        path.filter((id) => !layer.entries[id].unmapped),
      );
    for (const [code, entry] of Object.entries(layer.entries)) {
      for (const iso of entry.links) {
        const path = byPlace.get(iso) ?? [];
        if (!path.includes(code)) path.push(code);
        byPlace.set(iso, path);
      }
    }
  }
  const related = new Map<string, string[]>();
  for (const [iso, codes] of byPlace) {
    for (const code of codes) {
      if (!related.has(code)) related.set(code, []);
      related.get(code)!.push(iso);
    }
  }
  return {
    byPlace,
    related,
    referenceRules: changesFor(layer.year),
    adjacent: neighbors(layer.objects.countries.geometries),
  };
}
const indexes = new WeakMap<HistoryLayer, ReturnType<typeof indexLayer>>();
export function historicalAtlas(layer: HistoryLayer, modern: AtlasData, year = layer.year): AtlasData {
  const shapes = layer.objects.countries.geometries;
  let index = indexes.get(layer);
  if (!index) {
    index = indexLayer(layer);
    indexes.set(layer, index);
  }
  const { byPlace, adjacent, referenceRules, related: placesByCode } = index;
  const rules = year === layer.year ? referenceRules : changesFor(year);
  const mapYear = referenceFor(year).sourceYear;
  const records: CountryDatabase = {};
  const indices = new Map(shapes.map((g, i) => [String(g.id), i]));
  for (const code in layer.entries) {
    const i = indices.get(code);
    const g = i === undefined ? undefined : shapes[i];
    const { name: base, english: original, center, ...metadata } = layer.entries[code];
    const change = metadata.supplemental ? undefined : rules.get(base);
    const name = change?.name ?? base;
    if (Object.hasOwn(records, name)) throw new Error("Duplicate region " + name);
    const english = change?.english ?? original;
    // The same shape can stand for different governments across years.
    const identity = referenceRules.get(base)?.name ?? base;
    const guide = metadata.supplemental ? undefined : name === identity ? code : change?.guide;
    const related = placesByCode.get(code) ?? [];
    const period = {
      ...metadata,
      year,
      mapYear: metadata.source === 1 ? layer.start : mapYear,
      change,
      guide,
      related,
      subject: change ? (change.subject ?? null) : metadata.subject,
    };
    const matches = [
      ...new Set([
        ...related.filter((iso) => byPlace.get(iso)?.[0] === code),
        ...period.links.filter((iso) => !byPlace.has(iso)),
      ]),
    ];
    const aliases = matches.flatMap((c) => {
      const place = modern.catalog.byCode.get(c);
      return place ? [place.name, place.english, place.code] : [];
    });
    aliases.push(...keywordsFor(name));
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
      areaKm2: layer.areas?.[code] ?? (g ? geoArea(feature(layer, g)) * 6371 ** 2 : 0),
      borders:
        i === undefined ? [] : adjacent[i].filter((j) => j !== i).map((j) => String(shapes[j].id)),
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
  }
  const catalog = createCatalog(records);
  const cities = sites
    .filter(([, , , first, last]) => year >= first && year <= last)
    .map(([name, x, y]) => ({ name, point: [x, y] as Coordinates, rank: 1, capital: false }));
  const highlights: Record<string, string[]> = worldlinks;
  const contemporaries = highlights[layer.year].flatMap(
    (base) => catalog.byName(rules.get(base)?.name ?? base) ?? [],
  );
  return {
    year,
    mapYear: layer.start ?? mapYear,
    contemporaries,
    conflicts: activeWars(year),
    byPlace,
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
    countriesByArea: catalog.countries
      .filter((c) => !c.period?.unmapped)
      .sort((a, b) => b.areaKm2 - a.areaKm2),
  };
}

// Coalesce rapid year steps within the same book. A cancelled selection
// cannot commit stale results, but its shared in-flight download is reusable.
const books = new Map<Year, Promise<ReturnType<typeof openBook>>>();
// The active pair includes the catalog and adjacency index. Keep the
// reader responsive while alternating between the two sides of an event.
const snapshots = new Map<number, { modern: AtlasData; atlas: AtlasData }>();
export async function fetchEra(year: Year, modern: AtlasData, signal: AbortSignal) {
  signal.throwIfAborted();
  const cached = snapshots.get(year);
  if (cached?.modern === modern) {
    snapshots.delete(year);
    snapshots.set(year, cached);
    return cached.atlas;
  }
  const key = referenceFor(year).year;
  let pending = books.get(key);
  if (!pending) {
    pending = fetch(import.meta.env.BASE_URL + "history/borders/" + key + ".json").then(
      async (response) => {
        if (!response.ok) throw new Error("Map " + key);
        const book = (await response.json()) as BorderBook;
        if (book.year !== key) throw new Error("Wrong historical layer");
        return openBook(book);
      },
    );
    const task = pending;
    pending.catch(() => {
      if (books.get(key) === task) books.delete(key);
    });
    if (books.size >= 3) books.delete(books.keys().next().value!);
  } else books.delete(key);
  books.set(key, pending);
  const get = await pending;
  signal.throwIfAborted();
  const atlas = historicalAtlas(get(year), modern, year);
  snapshots.set(year, { modern, atlas });
  if (snapshots.size > 2) snapshots.delete(snapshots.keys().next().value!);
  return atlas;
}
