import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { geoArea, geoContains } from "d3-geo";
import { feature } from "topojson-client";
import { createCatalog, type CountryDatabase } from "../src/data/catalog.ts";
import type { Borders } from "../src/data/load.ts";
import { frame, viewFor } from "../src/atlas/camera.ts";

function data<T>(name: string): T {
  return JSON.parse(readFileSync(new URL("../public/data/" + name + ".json", import.meta.url), "utf8"));
}
const catalog = createCatalog(data<CountryDatabase>("countries"));
const { countries, byName, byCode, search, neighbors, ranking } = catalog;

test("country names, capitals, local spellings and ISO codes resolve to the same record", () => {
  for (const [query, code] of [
    ["대한민국", "KOR"],
    [" 한국 ", "KOR"],
    ["South Kórea", "KOR"],
    ["대한 민국", "KOR"],
    ["seoul", "KOR"],
    ["kr", "KOR"],
    ["서울", "KOR"],
    ["korea", "KOR"],
    ["U.S.A.", "USA"],
    ["영국", "GBR"],
    ["uk", "GBR"],
    ["Türkiye", "TUR"],
    ["터키", "TUR"],
    ["日本", "JPN"],
    ["프랑스", "FRA"],
    ["Washington DC", "USA"],
    ["도미니카 공화국", "DOM"],
    ["도미니카", "DMA"],
    ["인도", "IND"],
    ["베이징", "CHN"],
    ["Paris", "FRA"],
    ["조지아", "GEO"],
    ["조선", "PRK"],
    ["캔버라", "AUS"],
    ["Vatican", "VAT"],
    ["Taipei", "TWN"],
  ]) {
    assert.equal(search(query)[0]?.code, code, query);
  }
  assert.deepEqual(search("일치하지 않는 국가"), []);
  for (const c of countries) {
    for (const key of [c.name, c.english, c.code, c.iso2]) {
      assert.equal(byName(key)?.code, c.code, key);
      assert.equal(search(key)[0]?.code, c.code, key);
    }
  }
});

test("codes, flags, borders, administrative data and indicators are complete or explicitly null", () => {
  assert.equal(countries.length, 250);
  assert.equal(byCode.size, countries.length);
  assert.equal(new Set(countries.map((c) => c.iso2)).size, countries.length);
  for (const c of countries) {
    assert.match(c.code, /^[A-Z]{3}$/);
    assert.match(c.iso2, /^[A-Z]{2}$/);
    assert.ok(c.areaKm2 > 0 && c.government.type && c.region && c.subregion && c.officialName, c.name);
    assert.equal(c.flag.svg, "flags/" + c.iso2.toLowerCase() + ".svg");
    assert.match(c.flag.emoji, /^\p{Regional_Indicator}{2}$/u);
    assert.match(readFileSync(new URL("../public/" + c.flag.svg, import.meta.url), "utf8"), /<svg/);
    assert.ok(
      c.borders.every((id) => id !== c.code && byCode.get(id)?.borders.includes(c.code)),
      c.name,
    );
    assert.equal(neighbors(c).length, new Set(c.borders).size);
    for (const field of [c.population, ...Object.values(c.economy), ...Object.values(c.society)]) {
      if (field === null) continue;
      assert.ok(
        Number.isFinite(field.value) && field.unit && field.source && field.year >= 2000,
        c.name,
      );
    }
    if (c.unMember) {
      assert.ok(c.capitals.length > 0 && c.capitals.every((t) => t.ko && t.en), c.name);
      assert.ok(c.languages.length && c.currencies.length, c.name);
      assert.equal(c.population?.year, 2024, c.name);
      assert.equal(c.economy.gdp?.year, 2024, c.name);
      assert.equal(c.economy.gdp?.unit, "USD");
      assert.ok(c.population!.value > 0 && c.economy.gdp!.value > 0);
    }
  }
  assert.deepEqual(
    neighbors(byName("한국")!).map((n) => n.name),
    ["북한"],
  );
  assert.deepEqual(neighbors(byName("일본")!), []);
});

test("a quiz can rank the 193 UN members within one year without converting gaps to zero", () => {
  const members = ranking(
    (c) => c.economy.gdp,
    2024,
    (c) => c.unMember,
  );
  assert.equal(members.length, 193);
  assert.equal(members[0].country.code, "USA");
  const population = ranking(
    (c) => c.population,
    2024,
    (c) => c.unMember,
  );
  assert.equal(population.length, 193);
  assert.equal(population[0].country.code, "IND");
  assert.equal(
    ranking(
      (c) => c.economy.gdp,
      1900,
      () => true,
    ).length,
    0,
  );
  assert.equal(
    ranking(
      (c) => c.economy.gdp,
      2024,
      (c) => c.code === "ATA",
    ).length,
    0,
  );
});

test("both maps have a polygon for every country, with the focus inside the correct border", () => {
  for (const file of ["boundaries", "overview"]) {
    const t = data<Borders>(file);
    const shapes = feature(t, t.objects.countries).features;
    for (const c of countries) {
      const shape = shapes.find((s) => s.id === c.code);
      assert.ok(shape, c.name);
      const area = geoArea(shape);
      assert.ok(area > 0 && area < 2 * Math.PI, c.name);
      if (file === "boundaries") assert.ok(geoContains(shape, c.center), c.name);
    }
  }
  for (const [w, h] of [
    [375, 730],
    [960, 680],
    [1440, 824],
  ]) {
    for (const c of countries) {
      for (const mode of ["map", "globe"] as const) {
        const camera = viewFor(mode, frame(w, h, true), c);
        assert.ok(Number.isFinite(camera.scale) && camera.scale > 0);
        assert.deepEqual([camera.lon, camera.lat], c.center);
      }
    }
  }
});
