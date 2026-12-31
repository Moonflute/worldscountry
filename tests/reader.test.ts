import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import { createCatalog, type CountryDatabase } from "../src/data/catalog.ts";
import { changesFor } from "../src/data/chronicle.ts";
import { countryId, atLocation, yearOf, years, yearKey, eras, dateLabel } from "../src/data/history.ts";
import { historicalAtlas, type HistoryLayer } from "../src/data/load-era.ts";
import type { AtlasData, Borders } from "../src/data/load.ts";
import { colors, indicators, metrics, noValue, paint, type Indicator } from "../src/data/indicators.ts";
import { buildGuide, type Guide } from "../src/data/guide.ts";
import { groups } from "../src/data/organizations.ts";

function read<T>(path: string): T {
  return JSON.parse(readFileSync("public/" + path + ".json", "utf8"));
}
const catalog = createCatalog(read<CountryDatabase>("data/countries"));
const korea = catalog.byCode.get("KOR")!;
const borders = read<Borders>("data/overview");
const modern: AtlasData = {
  catalog,
  borders,
  overview: borders,
  countriesByArea: catalog.countries,
  cities: [],
};
const anchorNames: Record<number, string> = {
  400: "백제",
  800: "통일 신라",
  1000: "고려",
  1279: "고려",
  1500: "조선",
  1783: "조선",
  1900: "대한제국",
  1914: "일제강점기 조선",
  1945: "미군정기 남한",
  1960: "대한민국",
  1994: "대한민국",
};
years.forEach((year, index) => {
  test(
    year + " atlas has a searchable, geographically valid index with no present-day statistics",
    () => {
      const data = read<HistoryLayer>("history/" + year);
      const atlas = historicalAtlas(data, modern);
      const book = atlas.catalog;
      assert.equal(atlas.year, year);
      assert.equal(book.byCode.size, Object.keys(data.entries).length);
      assert.ok(book.byName(changesFor(year).get(eras[index].focus)?.name ?? eras[index].focus));
      assert.equal(book.countries.length, data.objects.countries.geometries.length);
      assert.equal(yearOf("#" + year), year);
      assert.equal(yearOf("#" + yearKey(year) + "-world"), year);
      if (anchorNames[year]) {
        assert.equal(atLocation(atlas, korea)?.name, anchorNames[year]);
        assert.equal(book.search("대한민국")[0].name, anchorNames[year]);
      }
      assert.equal(atLocation(atlas, undefined), undefined);
      const linked = new Set<string>();
      for (const g of data.objects.countries.geometries) {
        const c = book.byCode.get(String(g.id))!;
        assert.equal(c.period?.year, year);
        assert.equal(yearOf("#" + c.code), year);
        assert.equal(book.search(c.name)[0], c);
        assert.equal(c.population, null);
        assert.equal(c.economy.gdp, null);
        assert.equal(c.unMember, false);
        assert.ok(c.areaKm2 > 0 && c.areaKm2 < 5e7, c.name);
        assert.ok(geoContains(feature(data, g), c.center), c.name);
        for (const code of c.period!.links) {
          assert.ok(catalog.byCode.has(code));
          assert.ok(!linked.has(code));
          linked.add(code);
        }
        for (const code of c.borders) assert.ok(book.byCode.get(code)?.borders.includes(c.code));
      }
      if (year === 1500) assert.equal(book.search("Joseon")[0].code, "H1500-055");
      if (year === 1960) assert.equal(book.search("소련")[0].english, "USSR");
    },
  );
});
test("reader coverage, memberships and routing", () => {
  const profiles = catalog.countries.map((c) => c.profile);
  assert.ok(profiles.every((text) => text && text.length > 30));
  assert.equal(new Set(profiles).size, 250);
  assert.deepEqual(groups("KOR"), ["G20", "OECD", "APEC"]);
  assert.ok(groups("TLS").includes("ASEAN"));
  assert.ok(groups("SWE").includes("NATO"));
  for (const hash of ["#KOR", "#world", "#0", "#bc3001", "#quiz", "#1500x"])
    assert.equal(yearOf(hash), undefined);
});
test("thematic maps distinguish older or missing observations from the lowest bucket", () => {
  for (const metric of metrics) {
    const fills = paint(catalog.countries, metric);
    assert.equal(fills.size, 250);
    const { value, breaks } = indicators[metric];
    for (const c of catalog.countries) {
      const s = value(c);
      assert.equal(
        fills.get(c.code),
        s?.year === 2024 ? colors[breaks.filter((n) => n <= s.value).length] : noValue,
      );
    }
  }
  assert.equal(paint([korea], "population", 1900).get("KOR"), noValue);
});
test("WDI series use the year index and preserve missing values", () => {
  const { years: dates, series } = read<{
    years: number[];
    series: Record<string, Partial<Record<Indicator, (number | null)[]>>>;
  }>("data/trends");
  assert.equal(dates[0], 1960);
  assert.ok(dates.includes(1994));
  assert.equal(dates.at(-1), 2024);
  assert.ok(dates.every((y, i) => !i || y > dates[i - 1]));
  assert.equal(Object.keys(series).length, 216);
  assert.equal(series.KOR.population?.[0], 25012374);
  assert.equal(series.KOR.population?.at(-1), korea.population?.value);
  let missing = 0;
  for (const [code, row] of Object.entries(series)) {
    assert.ok(catalog.byCode.has(code));
    for (const [key, values] of Object.entries(row)) {
      assert.ok(metrics.includes(key as Indicator));
      assert.equal(values.length, dates.length);
      for (const n of values)
        if (n == null) missing++;
        else assert.ok(Number.isFinite(n) && n >= 0);
    }
  }
  assert.ok(missing > 0);
});
test("centuries are ordered across BCE and CE with no year zero", () => {
  assert.equal(years.length, 66);
  assert.equal(years[0], -3000);
  assert.equal(yearOf("#bc3000"), -3000);
  assert.equal(yearOf("#Hbc3000-004"), -3000);
  assert.equal(yearOf("#bc1-world"), -1);
  assert.equal(dateLabel(-1), "기원전 1년");
  assert.ok(years.every((year, i) => year && (!i || years[i - 1] < year)));
  const ancient = historicalAtlas(read<HistoryLayer>("history/-3000"), modern);
  for (const name of ["이집트 문명", "메소포타미아 문명", "인더스 문명", "황허 문명"]) {
    assert.equal(ancient.catalog.search(name)[0].name, name);
  }
});
test("identity, transitions and territorial overlap have distinct semantics", () => {
  const guide = read<Guide>("history/guide");
  const links = buildGuide(guide);
  const rows = new Map<string, string>(catalog.countries.map((c) => [c.code, c.name]));
  for (const year of years) {
    for (const [id, item] of Object.entries(read<HistoryLayer>("history/" + year).entries))
      rows.set(id, item.name);
  }
  const grouped = new Set<string>();
  for (const versions of Object.values(guide.states)) {
    for (const [code, y, name] of versions) {
      const base = rows.get(code)!;
      assert.equal(y ? (changesFor(y).get(base)?.name ?? base) : base, name);
      assert.equal(yearOf("#" + code) ?? null, y);
      assert.ok(!grouped.has(code));
      grouped.add(code);
      for (const {
        target: [id, year, actual],
      } of links(code)!.events) {
        const other = rows.get(id)!;
        assert.equal(year ? (changesFor(year).get(other)?.name ?? other) : other, actual);
      }
    }
  }
  for (const [id, y, name] of read<[string, number, string, string][]>("history/find")) {
    const base = rows.get(countryId("#" + id)!)!;
    assert.equal(changesFor(y).get(base)?.name ?? base, name);
    assert.equal(yearOf("#" + id), y);
  }
  const joseon = links("H1500-055")!;
  assert.equal(joseon.versions.length, 19);
  assert.deepEqual(
    joseon.events.map((e) => [e.when, e.target[2]]),
    [
      [1392, "고려"],
      [1897, "대한제국"],
    ],
  );
  assert.equal(links("KOR")?.events.at(-1)?.kind, "정부 수립");
  assert.equal(links("H1960-137")?.events.filter((e) => !e.before).length, 15);
  assert.equal(links("RUS")?.events[0].target[2], "소련");
});
