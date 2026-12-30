import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { feature } from "topojson-client";
import { geoContains, geoOrthographic } from "d3-geo";
import { createCatalog } from "../src/data/catalog.ts";
import { frame, globeZoom, type Camera } from "../src/atlas/camera.ts";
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
    for (const scale of [3000, 24000, 700000]) {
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
