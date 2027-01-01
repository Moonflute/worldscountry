// Run after frontiers.py. Validate effective maps by their polygon *coordinates*,
// excluding labels, camera positions, pack-local IDs and references to articles.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { openBook } from "../../src/data/frontiers.ts";
import { comparisons, atPoint } from "../../src/data/border-time.ts";
import { geoContains } from "d3-geo";
import { feature } from "topojson-client";
import { yearKey, eras, stepYear } from "../../src/data/history.ts";
import { changesFor } from "../../src/data/chronicle.ts";
const load = (name) => JSON.parse(readFileSync("public/history/" + name + ".json", "utf8"));
const save = (path, data) => writeFileSync(path, JSON.stringify(data) + "\n");
const names = new Set(load("find").map((r) => r[2]));
const index = new Map();
// The two sides of a comparison must agree with the polygons a reader
// can actually select. Modern codes are search hints, not succession links.
const modern = JSON.parse(readFileSync("public/data/boundaries.json", "utf8"));
const shapes = modern.objects.countries.geometries.map((g) => [g.id, feature(modern, g)]);
const terms = Object.fromEntries(
  comparisons.map((c) => [
    c.id,
    [null, null, shapes.find(([, shape]) => geoContains(shape, c.point))?.[0] ?? ""],
  ]),
);
const dates = [],
  maps = new Set();
let previous = "";

for (const era of eras) {
  const book = load("borders/" + era.year);
  const resolve = openBook(book);
  // Compare the actual drawn edges after decoding and simplification.
  // Ignore arc cuts, winding, shared edges and changes of ownership that
  // leave every line in place (including between independent books).
  const stamps = [];
  const edges = new Map();
  const namesOfEdges = [];
  for (const [i, [year, keys]] of book.frames.entries()) {
    const layer = resolve(year);
    const ids = new Set();
    for (const [j, g] of layer.objects.countries.geometries.entries()) {
      const k = keys[j];
      if (!stamps[k]) {
        const list = [];
        for (const polygon of feature(layer, g).geometry.coordinates)
          for (const ring of polygon) {
            let prev;
            for (const [x, y] of ring) {
              const point = Math.round(x * 1e5) * 20000000 + Math.round(y * 1e5);
              if (prev !== undefined && prev !== point) {
                const key = prev < point ? prev + "/" + point : point + "/" + prev;
                if (!edges.has(key)) {
                  edges.set(key, edges.size);
                  namesOfEdges.push(key);
                }
                list.push(edges.get(key));
              }
              prev = point;
            }
          }
        stamps[k] = list;
      }
      for (const edge of stamps[k]) ids.add(edge);
    }
    const state = createHash("sha256")
      .update(
        Array.from(ids, (id) => namesOfEdges[id])
          .sort()
          .join(";"),
      )
      .digest("hex");
    const changed = state !== previous;
    if (changed) dates.push(year);
    maps.add(state);
    previous = state;
    const last = book.frames[i + 1] ? stepYear(book.frames[i + 1][0], -1) : era.to;
    for (const event of comparisons) {
      for (const [slot, when] of [event.before, event.year].entries()) {
        if (when < year || when > last) continue;
        const code = atPoint(layer, event.point);
        const entry = layer.entries[code];
        if (!entry) throw Error("No comparison point for " + event.id);
        terms[event.id][slot] = entry.supplemental
          ? entry.name
          : (changesFor(when).get(entry.name)?.name ?? entry.name);
      }
    }
    const titles = changesFor(year);
    const found = new Set();
    for (const k of keys) {
      const [id, , , , , , area] = book.variants[k];
      const p = layer.entries[id];
      const name = p.supplemental ? p.name : (titles.get(p.name)?.name ?? p.name);
      if (found.has(name)) throw Error("Duplicate: " + year + " " + name);
      found.add(name);
      if (!p.supplemental || names.has(name)) continue;
      const hash = year === era.year ? id : yearKey(year) + "/" + id;
      const score = Math.log(1 + area) + Math.log(1 + last - year);
      if (!index.has(name) || index.get(name).score < score)
        index.set(name, { score, item: [hash, year, name, p.english] });
    }
  }
}
for (const [id, [a, b]] of Object.entries(terms))
  if (!a || !b || a === b) throw Error("Missing change for " + id);
save("scripts/history/border-terms.json", terms);
save("scripts/history/steps.json", dates);
save(
  "public/history/frontier-names.json",
  [...index.values()].map((row) => row.item),
);
console.log(
  "Border intervals",
  dates.length,
  "unique states",
  maps.size,
  "additional names",
  index.size,
);
