import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { feature } from "topojson-client";
import { geoContains, geoOrthographic } from "d3-geo";
import { createCatalog } from "../src/data/catalog.ts";
import { flatRegion, covers } from "../src/atlas/flat.ts";
import {
  frame,
  globeZoom,
  longitudeScale,
  maxScale,
  minScale,
  reproject,
  viewFor,
  wrap,
  type Camera,
} from "../src/atlas/camera.ts";
import type { Borders } from "../src/data/load.ts";
import { visibleExtent, tileURL, tilePlan, parentTile } from "../src/atlas/tiles.ts";

test("all focus points stay on land at full border resolution", () => {
  const { countries } = createCatalog(JSON.parse(readFileSync("public/data/countries.json", "utf8")));
  for (const c of countries) {
    const t = JSON.parse(readFileSync("public/detail/" + c.code + ".json", "utf8"));
    const f = feature(t, t.objects.border);
    assert.equal(t.objects.border.id, c.code);
    assert.ok(geoContains(f, c.center), c.code);
  }
});

test("country views fit the selected outline around the pin on both projections", () => {
  const { countries } = createCatalog(JSON.parse(readFileSync("public/data/countries.json", "utf8")));
  const top: Borders = JSON.parse(readFileSync("public/data/boundaries.json", "utf8"));
  const outlines = new Map(feature(top, top.objects.countries).features.map((g) => [g.id, g.geometry]));
  for (const [w, h] of [
    [938, 848],
    [390, 572],
    [320, 329],
    [1060, 460],
  ]) {
    const f = frame(w, h, false);
    for (const mode of ["map", "globe"] as const) {
      const world = viewFor(mode, f);
      if (mode === "globe") assert.ok(world.scale * 2 < Math.min(w, h));
      for (const country of countries) {
        const outline = outlines.get(country.code)!;
        const c = viewFor(mode, f, country, outline);
        const key = [country.code, w, h, mode].join(" ");
        assert.ok(c.scale >= minScale(mode, f) && c.scale <= maxScale(mode), key);
        assert.deepEqual([c.lon, c.lat], country.center);
        if (!["LUX", "KOR", "USA", "CHL", "CHN", "RUS", "SGP", "VAT"].includes(country.code)) continue;
        assert.ok(c.scale > world.scale, key);
        const projection = geoOrthographic().translate([0, 0]).rotate([-c.lon, -c.lat]).scale(c.scale);
        const project = ([lon, lat]: number[]) =>
          mode === "map"
            ? [wrap(lon - c.lon) * longitudeScale(c), (lat - c.lat) * c.scale]
            : projection([lon, lat])!;
        const polygons =
          outline.type === "Polygon"
            ? [outline.coordinates]
            : outline.type === "MultiPolygon"
              ? outline.coordinates
              : [];
        const mainland = polygons.find((coordinates) =>
          geoContains({ type: "Polygon", coordinates }, country.center),
        )!;
        const points = mainland[0].map(project);
        const x = Math.max(...points.map((p) => Math.abs(p[0])));
        const y = Math.max(...points.map((p) => Math.abs(p[1])));
        assert.ok(x <= w * 0.4 && y <= h * 0.4, key + " clipped");
        if (country.code === "VAT") assert.ok(Math.max(x, y) > 28, key);
        else assert.ok(Math.max(x / w, y / h) >= 0.22, key + " too distant");
        if (country.code === "LUX") {
          const height = Math.max(...points.map((p) => p[1])) - Math.min(...points.map((p) => p[1]));
          assert.ok(height > h * 0.49 && height < h * 0.76, key);
          assert.ok(viewFor(mode, f, country).scale > world.scale * 30, key + " fallback");
        }
      }
    }
  }
});

test("detached islands do not zoom out a date-line selection", () => {
  const { byCode } = createCatalog(JSON.parse(readFileSync("public/data/countries.json", "utf8")));
  const selected = { ...byCode.get("FJI")!, center: [179.9, -17] as [number, number] };
  const f = frame(390, 572, false);
  const island = [
    [
      [179.6, -17.3],
      [179.6, -16.7],
      [-179.6, -17],
      [179.6, -17.3],
    ],
  ];
  const remote = [
    [
      [70, 0],
      [70, 1],
      [71, 0],
      [70, 0],
    ],
  ];
  for (const mode of ["map", "globe"] as const) {
    const one = viewFor(mode, f, selected, { type: "Polygon", coordinates: island });
    const both = viewFor(mode, f, selected, { type: "MultiPolygon", coordinates: [remote, island] });
    assert.deepEqual(one, both);
    assert.ok(both.scale > viewFor(mode, f).scale * 50);
  }
});

test("WGS84 tile edges and parents wrap correctly across the date line", () => {
  const tiles = tilePlan({ west: 178, east: 183, north: 1, south: -1 }, 94, "satellite");
  assert.ok(tiles.length > 2 && tiles.length <= 64);
  assert.ok(tiles.some((t) => t.col === 0 && t.west === 180));
  assert.ok(tiles.some((t) => t.col === 2 ** (t.z + 1) - 1));
  for (const t of tiles) {
    const parent = parentTile(t, "satellite", 1);
    assert.ok(parent.west <= t.west && parent.west + parent.span >= t.west + t.span);
    assert.ok(parent.north >= t.north && parent.north - parent.span <= t.north - t.span);
    assert.match(tileURL(t, "satellite"), /s2cloudless\/default\/WGS84\/\d+\/\d+\/\d+\.jpg$/);
  }
});
test("zoom chooses bounded detail and only the visible hemisphere", () => {
  const f = frame(1366, 768, true);
  const c = { lon: 128, lat: 36, scale: 300 };
  assert.equal(visibleExtent(c, f, "globe"), null);
  assert.equal(visibleExtent({ ...c, lat: 88, scale: 2500 }, f, "globe"), null);
  for (const mode of ["map", "globe"] as const) {
    for (const scale of [3000, 24000, 700000, maxScale(mode)]) {
      const extent = visibleExtent({ ...c, scale }, f, mode)!;
      assert.ok(
        extent.west <= c.lon && c.lon <= extent.east && extent.north >= c.lat && extent.south <= c.lat,
      );
      const tiles = tilePlan(extent, scale * 2, "terrain");
      assert.ok(tiles.length > 0 && tiles.length <= 64);
      assert.ok(
        tiles.every(
          (t) => t.z <= 13 && t.row >= 0 && t.row < 2 ** t.z && t.col >= 0 && t.col < 2 ** (t.z + 1),
        ),
      );
      if (scale === 700000) assert.equal(tiles[0].z, 13);
    }
  }
});
test("globe zoom preserves the position under the cursor", () => {
  const point: [number, number] = [92, -55];
  const project = (c: Camera) =>
    geoOrthographic().translate([0, 0]).rotate([-c.lon, -c.lat]).scale(c.scale);
  for (const lat of [-45, 0, 36, 58]) {
    const c = { lon: 175, lat, scale: 315 };
    const original = project(c).invert!(point)!;
    const next = globeZoom(c, 760, ...point);
    const [x, y] = project(next)(original)!;
    assert.ok(Math.hypot(x - point[0], y - point[1]) < 0.001);
  }
});
test("manifest shortcuts and install icons stay within the Pages project", () => {
  const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(m.display, "standalone");
  assert.equal(m.scope, "./");
  assert.equal(m.start_url, "./");
  assert.ok(m.shortcuts.some((s: { url: string }) => s.url === "./#quiz"));
  assert.ok(m.icons.some((s: { purpose: string }) => s.purpose === "maskable"));
  for (const icon of [...m.icons, { src: "./icons/icon-180.png", sizes: "180x180" }]) {
    const file = readFileSync("public/" + icon.src);
    assert.equal(file.readUInt32BE(16) + "x" + file.readUInt32BE(20), icon.sizes);
  }
});

test("flat cache covers the viewport and remains bounded at the poles and date line", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 520],
    [1366, 678],
    [1512, 850],
    [3840, 2160],
    [2048, 250],
  ]) {
    const f = frame(w, h, false);
    const world = viewFor("map", f);
    const global = flatRegion(world, f, 2, false);
    for (const lon of [-180, -170, 0, 127, 179.5]) {
      for (const lat of [-89, -30, 0, 52, 89]) {
        assert.ok(covers(global, { ...world, lon, lat }, f));
        for (const scale of [minScale("map", f), 10, 35, 1000, 24000, maxScale("map")]) {
          const c = { lon, lat, scale };
          for (const moving of [true, false]) {
            const region = flatRegion(c, f, 3, moving);
            assert.ok(covers(region, c, f), JSON.stringify({ f, c, region }));
            assert.ok(region.width <= 4096 && region.height <= 4096);
            assert.ok(region.width * region.height <= (moving ? 2610000 : 6210000));
          }
        }
      }
    }
  }
});
test("local map cache reuse crosses the date line and stops before exposing empty edges", () => {
  const f = frame(960, 700, false);
  const c = { lon: 179, lat: 15, scale: 40 };
  const region = flatRegion(c, f, 1, false);
  assert.ok(covers(region, { ...c, lon: -179 }, f));
  assert.ok(!covers(region, { ...c, lon: -120 }, f));
  assert.ok(!covers(region, { ...c, lat: 35 }, f));
  assert.ok(!covers(region, { ...c, scale: 16 }, f));
});

test("playback keeps a panned close-up through projection switches and respects zoom limits", () => {
  const viewport = frame(970, 640, false);
  const camera = { lon: 127.14, lat: 37.51, scale: 82 };
  const globe = reproject(camera, "globe", viewport);
  assert.equal(globe.lon, camera.lon);
  assert.equal(globe.lat, camera.lat);
  assert.ok(Math.abs((globe.scale * Math.PI) / 180 - camera.scale) < 1e-10);
  assert.deepEqual(reproject(globe, "map", viewport), camera);
  assert.equal(reproject({ ...camera, scale: 80000 }, "globe", viewport).scale, maxScale("globe"));
  assert.equal(reproject({ ...camera, scale: 1 }, "map", viewport).scale, minScale("map", viewport));
});
