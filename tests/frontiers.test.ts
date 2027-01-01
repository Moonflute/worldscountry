import index from "../scripts/history/border-terms.json" with { type: "json" };
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { geoArea } from "d3-geo";
import { feature } from "topojson-client";
import { openBook, type BorderBook } from "../src/data/frontiers.ts";
import { createCatalog, type CountryDatabase, type Coordinates } from "../src/data/catalog.ts";
import type { AtlasData, Borders } from "../src/data/load.ts";
import { historicalAtlas } from "../src/data/load-era.ts";
import { changesFor } from "../src/data/chronicle.ts";
import {
  yearOf,
  countryId,
  stepYear,
  readerHash,
  referenceFor,
  eras,
  borderYears,
} from "../src/data/history.ts";
import { comparisons, comparisonAt, compareView, atPoint, coverage } from "../src/data/border-time.ts";

function read<T>(path: string): T {
  return JSON.parse(readFileSync("public/" + path + ".json", "utf8"));
}
function data(year: number) {
  return read<BorderBook>("history/borders/" + year);
}
const catalog = createCatalog(read<CountryDatabase>("data/countries"));
const borders = read<Borders>("data/overview");
const modern: AtlasData = {
  catalog,
  borders,
  overview: borders,
  countriesByArea: catalog.countries,
  cities: [],
};
let key = 0,
  resolve: ReturnType<typeof openBook>;
function frame(date: number) {
  const ref = referenceFor(date).year;
  if (ref !== key) {
    key = ref;
    resolve = openBook(data(key));
  }
  return resolve(date);
}
function where(date: number, point: Coordinates) {
  const layer = frame(date);
  const code = atPoint(layer, point);
  if (!code) return;
  const row = layer.entries[code];
  return row.supplemental ? row.name : (changesFor(date).get(row.name)?.name ?? row.name);
}

test("all border frames are ordered, decodable and cover the calendar with unique selectable codes", () => {
  const dates = new Set<number>();
  for (const era of eras) {
    const book = data(era.year);
    assert.equal(book.year, era.year);
    assert.equal(book.frames[0][0], era.from);
    const resolve = openBook(book);
    const tested = new Set<number>();
    for (const [index, [year, ids]] of book.frames.entries()) {
      assert.ok(year && year <= era.to && (!index || year > book.frames[index - 1][0]));
      dates.add(year);
      const layer = resolve(year);
      const shapes = layer.objects.countries.geometries;
      assert.equal(new Set(shapes.map((g) => g.id)).size, ids.length);
      assert.equal(shapes.length, ids.length);
      const active = new Set<string>();
      const titles = changesFor(year);
      shapes.forEach((shape, i) => {
        const id = String(shape.id);
        const row = layer.entries[id];
        assert.ok(row && !row.unmapped);
        const name = row.supplemental ? row.name : (titles.get(row.name)?.name ?? row.name);
        assert.ok(!active.has(name), year + " " + name);
        active.add(name);
        if (tested.has(ids[i])) return;
        tested.add(ids[i]);
        const area = geoArea(feature(layer, shape)) * 6371 ** 2;
        assert.ok(
          area > 0 && area < 120e6 && Math.abs(area - layer.areas![id]) < 0.001,
          year + " " + id + " " + area,
        );
      });
      for (const [id, entry] of Object.entries(book.entries)) {
        assert.ok(layer.entries[id], entry.name);
      }
    }
    assert.equal(tested.size, book.variants.length);
    assert.equal(resolve(era.to).start, book.frames.at(-1)![0]);
  }
  assert.ok(borderYears.length > 550);
  assert.deepEqual(
    [...dates].filter((date) => borderYears.includes(date)),
    borderYears,
  );
  assert.equal(coverage(475).startsWith("475"), true);
});

test("the same location changes hands in every comparison in both shareable years", () => {
  assert.ok(comparisons.length >= 160);
  assert.equal(new Set(comparisons.map((c) => c.id)).size, comparisons.length);
  for (const c of comparisons) {
    assert.equal(c.before, stepYear(c.year, -1));
    const views = [c.before, c.year].map((year) => {
      const hash = readerHash(year, undefined, undefined, undefined, c.id);
      assert.equal(yearOf(hash), year, hash);
      assert.equal(countryId(hash), undefined);
      assert.equal(comparisonAt(year, c.id), c);
      const view = compareView(historicalAtlas(frame(year), modern, year), c.id);
      assert.ok(view && !view.owner.period?.unmapped, hash);
      assert.equal(view.earlier, year === c.before);
      assert.equal(view.region, c.region);
      return view;
    });
    assert.notEqual(views[0].owner.name, views[1].owner.name, c.id);
    assert.deepEqual(
      views.map((v) => v.owner.name),
      index[c.id as keyof typeof index].slice(0, 2),
    );
    assert.equal(comparisonAt(stepYear(c.year, 1), c.id), undefined);
  }
});

test("Eastern and Western frontiers move at the event, including within a reference period", () => {
  const check = (pt: Coordinates, ...years: [number, string][]) => {
    for (const [date, name] of years) assert.equal(where(date, pt), name, date + " " + pt.join(","));
  };
  check(
    [127, 37.55],
    [474, "백제"],
    [475, "고구려"],
    [551, "백제"],
    [553, "신라"],
    [1592, "도요토미 정권"],
    [1593, "조선"],
    [1599, "조선"],
  );
  check([126.91, 36.28], [659, "백제"], [660, "당"], [676, "통일 신라"]);
  check([125.75, 39.03], [667, "고구려"], [668, "당"]);
  check([129.22, 35.84], [934, "신라"], [935, "고려"]);
  check([127.15, 35.83], [935, "후백제"], [936, "고려"]);
  check([104.06, 30.67], [262, "촉한"], [263, "위나라"], [280, "서진"]);
  check([116.38, 39.9], [1367, "원"], [1368, "명"], [1643, "명"], [1644, "청"]);
  check([126.54, 37.97], [1948, "대한민국"], [1953, "북한"]);
  check([12.48, 41.9], [394, "로마 제국"], [395, "서로마 제국"], [476, "오도아케르의 이탈리아"]);
  check([28.7, 41.1], [1452, "비잔티움 제국"], [1453, "오스만 제국"]);
  check(
    [21, 52.2],
    [1794, "폴란드 리투아니아 연방"],
    [1795, "프로이센"],
    [1807, "바르샤바 공국"],
    [1938, "폴란드"],
    [1939, "나치 독일"],
  );
  check(
    [2.35, 48.86],
    [842, "프랑크 왕국"],
    [843, "서프랑크 왕국"],
    [1940, "나치 독일"],
    [1944, "자유 프랑스"],
  );
  check([30.52, 50.45], [1941, "나치 독일"], [1990, "소련"], [1991, "우크라이나"]);
  check([90.4, 23.7], [1970, "파키스탄"], [1971, "방글라데시"]);
  check([31.57, 4.85], [2010, "수단"], [2011, "남수단"]);
  check([37.55, 47.1], [2021, "우크라이나"], [2022, "우크라이나 동·남부 점령지"]);
});

test("switching years reuses unchanged arcs, shapes and adjacent frames", () => {
  const resolve = openBook(data(400));
  const layer = resolve(474);
  assert.equal(resolve(473), layer);
  const next = resolve(475);
  assert.notEqual(next, layer);
  assert.equal(resolve(474), layer);
  assert.equal(next.arcs, layer.arcs);
  const earlier = new Set(layer.objects.countries.geometries);
  const shared = next.objects.countries.geometries.filter((g) => earlier.has(g));
  assert.ok(shared.length > earlier.size * 0.8 && shared.length < earlier.size);
});

test("the supplemental search index only links to displayed records", () => {
  const rows = read<[string, number, string][]>("history/frontier-names");
  assert.ok(rows.length > 850);
  for (const [path, date, name] of rows) {
    assert.equal(yearOf("#" + path), date);
    const item = frame(date).entries[countryId("#" + path)!];
    assert.ok(item.supplemental && !item.unmapped, path);
    assert.equal(item.name, name);
  }
});
