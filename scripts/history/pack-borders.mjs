// Treat every historical revision as part of the same topology. Shared
// borders are simplified just once. Shape and arc references survive jumps
// backwards as well as forwards, without replaying a chain of diffs.
import { readFileSync, writeFileSync } from "node:fs";
import { topology } from "topojson-server";
import { presimplify, simplify } from "topojson-simplify";
import { feature } from "topojson-client";
import { geoArea, geoPath } from "d3-geo";

const [src, dest] = process.argv.slice(2);
const data = JSON.parse(readFileSync(src, "utf8"));
const objects = {
  data: { type: "GeometryCollection", geometries: data.variants.map((row) => row.pop()) },
};
const topo = presimplify(topology(objects, 3600001));
for (const arc of topo.arcs) {
  // Small closed rings need at least three distinct vertices. Keep extra
  // vertices on short arcs so tiny island states remain selectable.
  if (arc.length <= 8) for (const point of arc) point[2] = Infinity;
  else if (arc[0][0] === arc.at(-1)[0] && arc[0][1] === arc.at(-1)[1])
    for (const p of [...arc].sort((a, b) => b[2] - a[2]).slice(0, 8)) p[2] = Infinity;
}
const simple = simplify(topo, 0.0011);
// Use the same precision for the stored vertices, bounds, winding and
// area. The topology grid depends on each book's original extent.
for (const arc of simple.arcs)
  for (const point of arc) {
    point[0] = Math.round(point[0] * 1e5) * 1e-5;
    point[1] = Math.round(point[1] * 1e5) * 1e-5;
  }
const path = geoPath(null);
const variants = simple.objects.data.geometries.map((g, i) => {
  // An extremely narrow coastal remainder can collapse during simplification
  // or cross the date line. D3 winds each ring on a sphere. Repair the
  // direction and drop zero-area slivers before indexing for hit testing.
  function fix(ring, hole) {
    const shape = { type: "Polygon", arcs: [ring] };
    const size = geoArea(feature(simple, shape));
    if (Math.min(size, 4 * Math.PI - size) < 1e-13) return null;
    return size > Math.PI * 2 !== hole
      ? ring
          .slice()
          .reverse()
          .map((k) => ~k)
      : ring;
  }
  const parts = g.type === "Polygon" ? [g.arcs] : g.arcs;
  const clean = parts.flatMap((rings) => {
    const exterior = fix(rings[0], false);
    if (!exterior) return [];
    return [
      [
        exterior,
        ...rings
          .slice(1)
          .map((ring) => fix(ring, true))
          .filter(Boolean),
      ],
    ];
  });
  if (!clean.length) throw Error("Degenerate " + [data.year, i, data.variants[i][0]]);
  g.type = "MultiPolygon";
  g.arcs = clean;
  const decoded = feature(simple, g);
  const area = Math.round(geoArea(decoded) * 6371000 ** 2) / 1e6;
  if (!(area > 0 && area < 120000000)) throw Error([data.year, i, data.variants[i][0], area]);
  const [id, kind, [x, y, span, links]] = data.variants[i];
  return [
    id,
    kind,
    x,
    y,
    span,
    links,
    Math.max(0.000001, Number(area.toFixed(3))),
    path
      .bounds(decoded)
      .flat()
      .map((n) => +n.toFixed(5)),
    g.arcs,
  ];
});
// Signed 5-bit variable-length deltas, 1e-5 degree quantization. Compress
// as ordinary JSON on Pages and decode only the arcs used by a selected map.
function delta(n) {
  let value = n < 0 ? -2 * n - 1 : 2 * n;
  let out = "";
  while (value > 31) {
    out += String.fromCharCode(63 + 32 + (value % 32));
    value = Math.floor(value / 32);
  }
  return out + String.fromCharCode(63 + value);
}
const arcs = simple.arcs.map((arc) => {
  let x = 0,
    y = 0,
    s = "";
  for (const [lon, lat] of arc) {
    const a = Math.round(lon * 1e5),
      b = Math.round(lat * 1e5);
    s += delta(a - x) + delta(b - y);
    x = a;
    y = b;
  }
  return s;
});
for (const entry of Object.values(data.entries)) {
  // Store reference points for entries that now only have a dictionary
  // reading, not a separate territory in some years.
  delete entry.links;
}
writeFileSync(dest, JSON.stringify({ ...data, variants, arcs }));
