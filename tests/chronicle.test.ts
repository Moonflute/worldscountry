import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCatalog, type CountryDatabase } from "../src/data/catalog.ts";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import { entryFor, readings } from "../src/data/articles.ts";
import { atLocation } from "../src/data/history.ts";
import type { AtlasData, Borders } from "../src/data/load.ts";
import { historicalAtlas, type HistoryLayer } from "../src/data/load-era.ts";
import {
  countryId,
  conflictId,
  dateLabel,
  stepYear,
  readerHash,
  firstYear,
  lastYear,
  eras,
  referenceFor,
  validYear,
  yearKey,
  yearOf,
} from "../src/data/history.ts";
import {
  activeWars,
  changes,
  changesFor,
  sidesAt,
  sitesAt,
  warRegion,
  wars,
} from "../src/data/chronicle.ts";
import { regionalPaths } from "../src/data/regions.ts";
import { buildGuide, type Guide, type PlaceIndex } from "../src/data/guide.ts";
import references from "../scripts/history/references.json" with { type: "json" };
import ranges from "../scripts/history/ranges.json" with { type: "json" };

function read<T>(file: string): T {
  return JSON.parse(readFileSync("public/" + file + ".json", "utf8"));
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
const layers = new Map(eras.map((e) => [e.year, read<HistoryLayer>("history/" + e.year)]));
const lookup = (year: number) => layers.get(referenceFor(year).year)!;
const display = (year: number, id: string) => {
  const entry = lookup(year).entries[id];
  assert.ok(entry, year + " " + id);
  return changesFor(year).get(entry.name)?.name ?? entry.name;
};
const sourceCheck = (ids: string[]) => {
  assert.ok(ids.length);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(Object.hasOwn(references, id), id);
};

test("every civil year resolves to exactly one explicit interval, including 1 BC to AD 1", () => {
  assert.equal(firstYear, -3000);
  assert.ok(!validYear(0));
  assert.equal(ranges.length, eras.length);
  assert.equal(new Set(eras.map((e) => e.sourceYear)).size, 54);
  assert.equal(stepYear(-1, 1), 1);
  assert.equal(stepYear(1, -1), -1);
  assert.equal(stepYear(firstYear, -1), firstYear);
  assert.equal(stepYear(lastYear, 1), lastYear);
  assert.throws(() => referenceFor(0));
  for (const [i, era] of eras.entries()) {
    assert.equal(era.year, ranges[i][1]);
    assert.equal(referenceFor(era.year), era);
    assert.ok(layers.has(era.sourceYear));
  }
  for (let y = firstYear; y <= lastYear; y++) {
    if (y === 0) continue;
    const ref = referenceFor(y);
    assert.ok(ref.from <= y && y <= ref.to);
    assert.equal(eras.filter((e) => e.from <= y && y <= e.to).length, 1);
    assert.equal(yearOf("#" + yearKey(y)), y);
    assert.equal(yearOf(readerHash(y)), y);
  }
  for (const h of [
    "#" + (lastYear + 1),
    "#0",
    "#bc0",
    "#bc-42",
    "#3001x",
    "#H1592-001",
    "#1592/H1500-055",
    "#1592abc",
    "#1592/H1600-xx-005",
    "#1392/H1400-115/extra",
    "#-3001",
  ])
    assert.equal(yearOf(h), undefined);
});

test("chronologies agree with the corresponding maps and never overwrite another name", () => {
  const members = new Map<number, string[]>();
  for (const [year, layer] of layers)
    members.set(
      year,
      Object.values(layer.entries).map((r) => r.name),
    );
  const allCodes = new Set([...layers.values()].flatMap((l) => Object.keys(l.entries)));
  for (const rule of changes) {
    assert.ok(validYear(rule.from) && rule.to >= rule.from);
    if (rule.guide) assert.ok(allCodes.has(rule.guide));
    assert.ok(rule.name && rule.english && rule.text.length >= 25);
    sourceCheck(rule.sources);
  }
  for (let y = firstYear; y <= lastYear; y++) {
    if (y === 0) continue;
    const names = members.get(referenceFor(y).year)!;
    const rules = changesFor(y);
    assert.equal(rules.size, changes.filter((c) => c.from <= y && y <= c.to).length);
    for (const base of rules.keys()) assert.ok(names.includes(base), dateLabel(y) + base);
    assert.equal(new Set(names.map((n) => rules.get(n)?.name ?? n)).size, names.length, dateLabel(y));
  }
});

test("a place index points to the correct label and country at the selected date", () => {
  const paths = new Map([...layers].map(([y, layer]) => [y, regionalPaths(y, layer.entries)]));
  const places = read<PlaceIndex>("history/places");
  for (const country of catalog.countries) {
    if (country.unMember) assert.ok(places[country.code]?.length, country.name);
  }
  for (const [iso, entries] of Object.entries(places)) {
    assert.ok(catalog.byCode.has(iso));
    for (const [i, [year, id, name]] of entries.entries()) {
      assert.ok(!i || entries[i - 1][0] >= year);
      assert.equal(display(year, id), name);
      const layer = lookup(year);
      const path = paths.get(layer.year)?.get(iso);
      assert.ok(path ? path.includes(id) : layer.entries[id].links.includes(iso));
    }
  }
});
test("both hemispheres follow regional transitions between map dates and shareable URLs", () => {
  const examples: [number, string, string][] = [
    [-221, "전한", "진 제국"],
    [10, "전한", "신나라"],
    [230, "위나라", "위나라"],
    [230, "촉한", "촉한"],
    [230, "손오", "손오"],
    [263, "서진", "위나라"],
    [270, "서진", "서진"],
    [-150, "고조선", "위만조선"],
    [618, "수", "당"],
    [1204, "비잔티움 제국", "라틴 제국과 동로마 계승국"],
    [1391, "조선", "고려"],
    [1392, "조선", "조선"],
    [1453, "비잔티움 제국", "오스만령 콘스탄티노폴리스"],
    [1534, "잉카 제국", "정복 이후 안데스와 잉카 잔존 세력"],
    [1592, "조선", "조선"],
    [1592, "센고쿠 시대 일본", "도요토미 정권"],
    [1603, "센고쿠 시대 일본", "에도 막부"],
    [1789, "프랑스", "혁명기 프랑스 왕국"],
    [1805, "프랑스", "프랑스 제1제국"],
    [1822, "포르투갈령 브라질", "브라질 제국"],
    [1840, "마오리", "마오리와 영국 식민지 뉴질랜드"],
    [1897, "대한제국", "대한제국"],
    [1898, "하와이", "미국령 하와이"],
    [1910, "일제강점기 조선", "일제강점기 조선"],
    [1911, "중화민국", "청"],
    [1912, "중화민국", "중화민국"],
    [1947, "미군정기 남한", "미군정기 남한"],
    [1948, "미군정기 남한", "대한민국"],
    [1956, "가나", "영국령 골드코스트"],
    [1957, "가나", "가나"],
    [1971, "방글라데시", "방글라데시"],
    [1976, "베트남", "베트남"],
    [1990, "독일", "독일"],
    [1992, "체코슬로바키아", "체코슬로바키아"],
    [1993, "체코", "체코"],
  ];
  for (const [year, base, name] of examples) {
    const layer = lookup(year);
    const view = historicalAtlas(layer, modern, year);
    const id = Object.keys(layer.entries).find((k) => layer.entries[k].name === base)!;
    const country = view.catalog.byCode.get(id)!;
    assert.equal(country?.name, name, dateLabel(year));
    assert.equal(view.catalog.search(name)[0], country);
    assert.equal(country.period?.year, year);
    assert.equal(country.period?.mapYear, referenceFor(year).sourceYear);
    const hash = readerHash(year, country);
    assert.equal(countryId(hash), id);
    assert.equal(yearOf(hash), year);
  }
});
test("each war has a sourced theatre, date-aware participants and positions for every year", () => {
  assert.ok(wars.length >= 100);
  assert.equal(new Set(wars.map((w) => w.id)).size, wars.length);
  for (const war of wars) {
    sourceCheck(war.sources);
    assert.match(war.id, /^[a-z0-9-]+$/);
    assert.ok(validYear(war.from) && validYear(war.to) && war.to >= war.from);
    assert.ok(!activeWars(war.from - 1).includes(war));
    assert.ok(!activeWars(war.to + 1).includes(war));
    for (const [name, start = war.from, end = war.to] of [...war.a, ...war.b]) {
      assert.ok(name && war.from <= start && start <= end && end <= war.to);
    }
    for (const [start, end, x, y, label] of war.sites) {
      assert.ok(war.from <= start && start <= end && end <= war.to && label);
      assert.ok(Math.abs(x) <= 180 && Math.abs(y) <= 90);
    }
    for (let y = war.from; y <= war.to; y++) {
      const locations = sitesAt(war, y);
      const sides = sidesAt(war, y);
      assert.ok(sides.every(Boolean) && sides[0] !== sides[1]);
      assert.ok(activeWars(y).includes(war));
      assert.ok(locations.length && warRegion(locations));
      assert.equal(locations.length, new Set(locations.map((l) => l.label)).size);
      const hash = readerHash(y, undefined, war.id);
      assert.equal(yearOf(hash), y);
      assert.equal(conflictId(hash), war.id);
    }
  }
  const imjin = wars.find((w) => w.id === "imjin")!;
  assert.ok(sitesAt(imjin, 1592).some((s) => s.label.includes("한산도")));
  assert.ok(!sitesAt(imjin, 1592).some((s) => s.label.includes("노량")));
  assert.ok(sitesAt(imjin, 1598).some((s) => s.label.includes("노량")));
  const ww2 = wars.find((w) => w.id === "ww2")!;
  assert.doesNotMatch(sidesAt(ww2, 1939).join(" "), /미국|소련|일본/);
  assert.match(sidesAt(ww2, 1942)[0], /미국/);
});
test("the bibliography links to HTTPS sources in the historical reading", () => {
  for (const [id, [title, url, kind]] of Object.entries(references)) {
    assert.ok(title && kind && new URL(url).protocol === "https:", id);
  }
});

test("the article resolver is date-aware, and every reading and citation is reachable", () => {
  const used = new Set<string>();
  const ids = new Set<string>();
  const allSources = new Set<string>([...wars, ...changes].flatMap((r) => r.sources));
  for (const item of readings) {
    assert.ok(!ids.has(item.key), item.key);
    ids.add(item.key);
    assert.ok(item.note[0] && item.note[1] && item.note[2].length >= 40, item.key);
    sourceCheck(item.sources);
    for (const k of item.sources) allSources.add(k);
    assert.equal(item.from === null, item.to === null);
    if (item.from && item.to) {
      assert.ok(validYear(item.from) && item.to >= item.from);
      for (const other of readings)
        if (other !== item && other.name === item.name && other.from && other.to)
          assert.ok(other.to < item.from || other.from > item.to, item.key);
    }
  }
  assert.equal(
    new Set(Object.values(references).map((r) => r[1])).size,
    Object.keys(references).length,
  );
  assert.deepEqual(new Set(Object.keys(references)), allSources);
  for (const era of eras) {
    const focus = changesFor(era.year).get(era.focus)?.name ?? era.focus;
    assert.ok(entryFor(era.year, focus), focus + " " + era.year);
    const entries = Object.values(layers.get(era.year)!.entries);
    for (let year = era.from; year <= era.to; year++) {
      if (year === 0) continue;
      const rules = changesFor(year);
      for (const { name } of entries) {
        const article = entryFor(year, rules.get(name)?.name ?? name);
        if (article) used.add(article.key);
      }
    }
  }
  assert.deepEqual(ids, used);
  for (const [y, capital] of [
    [1392, "개경"],
    [1402, "개경"],
    [1406, "한성"],
    [1592, "한성"],
  ] as const)
    assert.equal(entryFor(y, "조선")?.note[1], capital);
  assert.equal(entryFor(1250, "고려")?.note[1], "강화도 강도");
  assert.equal(entryFor(1271, "고려")?.note[1], "개경");
  assert.ok(entryFor(1446, "조선")?.sources.includes("sejong"));
  assert.notEqual(entryFor(1000, "가나")?.key, entryFor(1994, "가나")?.key);
});

test("regional navigation follows river valleys and simultaneous states without inventing succession", () => {
  const paths = read<PlaceIndex>("history/places");
  assert.ok(
    ["백제", "고구려", "신라", "가야"].every((n) =>
      paths.KOR.some(([y, , name]) => y === 400 && name === n),
    ),
  );
  assert.ok(paths.KOR.some(([y, , n]) => y === 1392 && n === "조선"));
  assert.ok(paths.KOR.some(([y, , n]) => y === 1897 && n === "대한제국"));
  for (const [year, iso, name] of [
    [-3000, "EGY", "이집트 문명"],
    [-3000, "CHN", "황허 문명"],
    [-3000, "IND", "인더스 문명"],
    [-3000, "IRQ", "메소포타미아 문명"],
    [-3000, "PER", "노르테치코 문명"],
    [-1300, "EGY", "이집트 신왕국"],
    [-221, "CHN", "진 제국"],
    [-200, "KOR", "고조선"],
    [230, "CHN", "위나라"],
    [1234, "KOR", "고려"],
    [1391, "KOR", "고려"],
    [1392, "KOR", "조선"],
    [1300, "MLI", "말리 제국"],
    [1492, "PER", "잉카 제국"],
    [1800, "NZL", "마오리"],
    [1948, "KOR", "대한민국"],
  ] as const) {
    const atlas = historicalAtlas(lookup(year), modern, year);
    assert.equal(atLocation(atlas, catalog.byCode.get(iso))?.name, name, iso + " in " + year);
  }
  const reference = historicalAtlas(lookup(1930), modern, 1930).catalog.byName("바이마르 공화국")!;
  assert.equal(reference.period?.guide, reference.code);
  const before = historicalAtlas(lookup(1391), modern, 1391).catalog.byName("고려")!;
  assert.notEqual(before.period?.guide, before.code);
  assert.equal(before.period?.guide, "H1300-110");
});

test("historic capitals fall in their expected study areas through reunification", () => {
  for (const [y, x, z, n] of [
    [230, 112.45, 34.62, "위나라"],
    [230, 104.06, 30.57, "촉한"],
    [230, 118.8, 32.04, "손오"],
    [230, 105.84, 21.03, "손오"],
    [270, 105.84, 21.03, "교지 일대"],
    [1937, 16.37, 48.21, "오스트리아"],
    [1938, 16.37, 48.21, "나치 독일"],
    [270, 104.06, 30.57, "서진"],
    [270, 118.8, 32.04, "손오"],
    [300, 118.8, 32.04, "서진"],
    [-200, 125.75, 39.05, "고조선"],
    [1200, 120.16, 30.25, "남송"],
    [1200, 116.4, 39.9, "금나라"],
    [1825, -77.04, -12.02, "페루"],
    [1825, -43.17, -22.9, "브라질 제국"],
    [1848, -99.1, 19.4, "멕시코"],
  ] as const) {
    const layer = lookup(y);
    const intersects = layer.objects.countries.geometries.filter((g) =>
      geoContains(feature(layer, g), [x, z]),
    );
    assert.deepEqual(
      intersects.map((g) => display(y, String(g.id))),
      [n],
      n + " " + y,
    );
  }
});

import { historicalSearch, type HistoricalRow } from "../src/data/dictionary.ts";
import { warResults } from "../src/data/war-search.ts";
import { siteLabel } from "../src/data/history.ts";
import keywords from "../scripts/history/aliases.json" with { type: "json" };
import warKeywords from "../scripts/history/war-terms.json" with { type: "json" };
import links from "../scripts/history/worldlinks.json" with { type: "json" };

test("world links resolve actual names in the selected year, across all reference maps", () => {
  assert.deepEqual(new Set(Object.keys(links).map(Number)), new Set(eras.map((e) => e.year)));
  for (const era of eras) {
    const names = (links as Record<string, string[]>)[era.year];
    assert.equal(new Set(names).size, names.length);
    assert.ok(names.length >= 5);
    for (const year of [era.year, era.from, era.to]) {
      const atlas = historicalAtlas(lookup(year), modern, year);
      const expected = names.map((n) => changesFor(year).get(n)?.name ?? n);
      assert.deepEqual(
        atlas.contemporaries?.map((c) => c.name),
        expected,
      );
      assert.ok(atlas.contemporaries?.every((c) => c.period?.year === year));
    }
  }
  const year = 1592;
  const map = historicalAtlas(lookup(year), modern, year);
  for (const name of ["조선", "명", "도요토미 정권", "무굴 제국", "오스만 제국", "신성 로마 제국"])
    assert.ok(map.contemporaries?.some((c) => c.name === name));
});

test("cross-era search resolves associated people, kingdoms and geographical names", () => {
  const rows = read<HistoricalRow[]>("history/find");
  const names = new Set(rows.map((r) => r[2]));
  for (const k of Object.keys(keywords)) assert.ok(names.has(k), k);
  const search = historicalSearch(rows);
  for (const [term, name, year] of [
    ["세종", "조선", 1446],
    ["비잔틴", "동로마 제국", 550],
    ["조위", "위나라", 230],
    ["촉나라", "촉한", 230],
    ["위촉오", "손오", 230],
    ["진시황", "진 제국", -221],
    ["아테네", "그리스 도시 국가", -450],
    ["만사 무사", "말리 제국", 1324],
    ["마추픽추", "잉카 제국", 1492],
  ] as const) {
    const hit = search(term).find((r) => r.name === name);
    assert.ok(hit, term);
    assert.equal(yearOf("#" + hit.code), year);
    assert.equal(display(year, countryId("#" + hit.code)!), name);
    const view = historicalAtlas(lookup(year), modern, year);
    assert.ok(view.catalog.search(term).some((c) => c.name === name));
  }
  assert.equal(search("삼국지").filter((r) => r.year === 230).length, 3);
  assert.equal(
    search("삼국지", 230, new Set(["촉한"])).some((r) => r.name === "촉한"),
    false,
  );
});
test("dated people, capitals and treaties open the corresponding year and timeline entry", () => {
  const rows = read<HistoricalRow[]>("history/find");
  const guide = read<{ highlights: Record<string, [string, number, string][]> }>("history/guide");
  const search = historicalSearch(rows);
  let count = 0;
  for (const [, , , , moments] of rows) {
    for (const [code, year, title] of moments ?? []) {
      const name = display(year, countryId("#" + code)!);
      assert.equal(yearOf("#" + code), year);
      assert.ok(
        guide.highlights[name].some(([id, y, label]) => id === code && y === year && label === title),
        title,
      );
      assert.ok(
        search(title).some((r) => r.code === code && r.name === name),
        title,
      );
      count++;
    }
  }
  assert.ok(count >= 100);
  for (const [term, year, name] of [
    ["웅진", 475, "백제"],
    ["사비", 538, "백제"],
    ["장수왕", 427, "고구려"],
    ["선덕여왕", 632, "신라"],
    ["사두정치", 293, "로마 제국"],
    ["루비콘강", -49, "로마 공화국"],
    ["포 츠 담 회 담", 1945, "폴란드"],
    ["넬슨 만델라", 1994, "남아프리카 공화국"],
  ] as const) {
    const hit = search(term, 1500, new Set([name])).find((r) => r.name === name);
    assert.equal(hit?.year, year, term);
  }
  assert.equal(search("베르됭 조약").filter((c) => c.year === 843).length, 3);
});

test("government, occupation and capitals change independently of a shared outline", () => {
  for (const [year, name, control] of [
    [1938, "캄보디아", "프랑스"],
    [1942, "캄보디아", "프랑스 식민 당국·일본군"],
    [1945, "캄보디아", null],
    [1938, "필리핀 자치령", "미국"],
    [1943, "점령기 필리핀", "일본군"],
    [1946, "필리핀", null],
    [1940, "노르웨이", "독일군"],
    [1943, "덴마크", "독일군"],
    [1938, "이라크 왕국", null],
    [1946, "독일 미국 점령지", "미국"],
  ] as const) {
    const atlas = historicalAtlas(lookup(year), modern, year);
    assert.equal(atlas.catalog.byName(name)?.period?.subject, control, year + " " + name);
  }
  for (const [y, name, capital] of [
    [400, "고구려", "국내성"],
    [427, "고구려", "평양"],
    [474, "백제", "한성"],
    [475, "백제", "웅진"],
    [537, "백제", "웅진"],
    [538, "백제", "사비"],
    [117, "로마 제국", "로마"],
    [293, "로마 제국", "니코메디아·밀라노 등"],
    [1914, "러시아 제국", "페트로그라드"],
  ] as const)
    assert.equal(entryFor(y, name)?.note[1], capital);
});

test("battle searches navigate to the right theatre and year rather than the start of a long war", () => {
  const search = historicalSearch(read<HistoricalRow[]>("history/find"));
  for (const id of Object.keys(warKeywords))
    assert.ok(
      wars.some((w) => w.id === id),
      id,
    );
  for (const [term, id, year, site] of [
    ["워털루", "napoleon", 1815, "워털루"],
    ["명량해전", "imjin", 1597, "명량 해협"],
    ["노량", "imjin", 1598, "노량 해역"],
    ["스탈린그라드", "ww2", 1942, "스탈린그라드"],
    ["귀주 대첩", "khitan3", 1019, "귀주 일대"],
    ["한국전쟁", "korea", 1950, undefined],
    ["6.25", "korea", 1950, undefined],
    ["정유재란", "imjin", 1597, undefined],
    ["WWII", "ww2", 1939, undefined],
    ["바르샤바 전투", "polish-soviet", 1920, "바르샤바"],
    ["노구교 사건", "sino-japanese2", 1937, "루거우차오"],
    ["Waterloo", "napoleon", 1815, "워털루"],
    ["인천상륙작전", "korea", 1950, "인천 상륙"],
    ["행주대첩", "imjin", 1593, "행주산성"],
    ["D-Day", "ww2", 1944, "노르망디"],
    ["살수대첩", "sui", 612, "살수 추정지"],
  ] as const) {
    const match = warResults(wars, term)[0];
    assert.equal(match.war.id, id);
    assert.equal(match.year, year);
    assert.equal(match.site, site);
    const href = "#" + search(term).find((r) => r.war)!.code;
    assert.equal(yearOf(href), year);
    assert.equal(conflictId(href), id);
    assert.equal(siteLabel(href), site);
  }
  assert.deepEqual(
    warResults(wars, "기원전 1274년").map((r) => r.war.id),
    ["kadesh"],
  );
  assert.equal(warResults(wars, "스탈린그라드", 1943)[0].year, 1943);
  assert.equal(warResults(wars, "미국").find((r) => r.war.id === "ww2")!.year, 1941);
  assert.equal(siteLabel("#1592-war-imjin/%EE"), undefined);
  for (const w of wars)
    for (const [from, , , , label, aliases = []] of w.sites) {
      for (const term of aliases)
        assert.ok(
          warResults(wars, term).some((r) => r.war === w && r.site === label && r.year === from),
          term,
        );
      const hash = readerHash(from, undefined, w.id, label);
      assert.equal(yearOf(hash), from);
      assert.equal(conflictId(hash), w.id);
      assert.equal(siteLabel(hash), label);
    }
});

test("capital names follow the selected date within shared maps", () => {
  for (const [year, city, other] of [
    [474, "한성", "웅진"],
    [475, "웅진", "한성"],
    [538, "사비", "웅진"],
    [426, "국내성", "평양성"],
    [427, "평양성", "국내성"],
    [1914, "페트로그라드", "상트페테르부르크"],
    [1942, "레닌그라드", "페트로그라드"],
    [1992, "상트페테르부르크", "레닌그라드"],
    [1959, "리우데자네이루", "브라질리아"],
    [1960, "브라질리아", "리우데자네이루"],
  ] as const) {
    const cities = historicalAtlas(lookup(year), modern, year).cities.map((c) => c.name);
    assert.ok(cities.includes(city), year + " " + city);
    assert.ok(!cities.includes(other), year + " " + other);
  }
});

test("small map units remain selectable without attributing a current border to a historical polity", () => {
  const guide = buildGuide(read<Guide>("history/guide"));
  const seen = new Set<string>();
  for (const [year, layer] of layers) {
    const view = historicalAtlas(layer, modern);
    for (const [version, item] of Object.entries(layer.entries)) {
      if (!item.locator) continue;
      seen.add(item.locator);
      const here = catalog.byCode.get(item.locator)!;
      const selected = atLocation(view, here)!;
      assert.equal(selected.code, version, year + " " + here.name);
      assert.equal(selected.period?.locator, here.code);
      assert.ok(!selected.unMember && !selected.population);
      assert.ok(entryFor(year, selected.name) || selected.period?.change, year + " " + selected.name);
    }
  }
  assert.equal(seen.size, 17);
  const path = guide(undefined, "말레이시아의 싱가포르주", "SGP")!;
  assert.deepEqual(
    path.highlights.map(([, year]) => year),
    [1350, 1819, 1942, 1959, 1963, 1965],
  );
  assert.deepEqual(path.events, []);
  assert.deepEqual(guide("SGP")?.highlights, path.highlights);
  for (const [year, iso, name] of [
    [-2000, "BHR", "딜문 중심지"],
    [1300, "FSM", "난마돌과 폰페이섬"],
    [1350, "SGP", "테마섹"],
    [1819, "SGP", "동인도 회사의 싱가포르 무역항"],
    [1942, "SGP", "일본 점령기 싱가포르"],
    [1963, "SGP", "말레이시아의 싱가포르주"],
    [1965, "SGP", "싱가포르"],
    [1938, "VUT", "뉴헤브리디스"],
    [1977, "TUV", "영국 통치기 엘리스 제도"],
    [1978, "TUV", "투발루"],
    [1978, "KIR", "영국 통치기 길버트 제도"],
    [1979, "KIR", "키리바시"],
    [1993, "PLW", "신탁 통치기 팔라우"],
    [1994, "PLW", "팔라우"],
  ] as const) {
    const view = historicalAtlas(lookup(year), modern, year);
    const country = atLocation(view, catalog.byCode.get(iso))!;
    assert.equal(country.name, name);
    assert.equal(yearOf(readerHash(year, country)), year);
  }
});
