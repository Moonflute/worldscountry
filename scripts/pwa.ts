import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Borders } from "../src/data/load.ts";

// Precompute planar bounds at build time. Both projections can then leave
// geometry outside the viewport in TopoJSON until it is actually needed.
const sources = ["countries", "cities", "boundaries", "overview"].map(
  (name) => "data/" + name + ".json",
);
const data = sources.map((file) => JSON.parse(readFileSync("dist/" + file, "utf8")));
const path = geoPath(null);
for (const topology of data.slice(2) as Borders[]) {
  for (const geometry of topology.objects.countries.geometries) {
    const shape = feature(topology, geometry);
    const [[west, south], [east, north]] = path.bounds(shape);
    geometry.bbox = [west, south, east, north];
  }
}
writeFileSync("dist/data/atlas.pack", gzipSync(JSON.stringify(data), { level: 9 }));
// Start the atlas request in parallel with JS on the first navigation.
const html = readFileSync("dist/index.html", "utf8");
writeFileSync(
  "dist/index.html",
  html.replace(
    "</head>",
    '<link rel="preload" href="./data/atlas.pack" as="fetch" crossorigin="anonymous" />\n  </head>',
  ),
);

// Ship flags as one compressed request for offline quizzes. Normal online
// navigation still works in browsers without service workers.
const flags = Object.fromEntries(
  readdirSync("dist/flags")
    .filter((name) => name.endsWith(".svg"))
    .sort()
    .map((name) => ["flags/" + name, readFileSync("dist/flags/" + name, "utf8")]),
);
writeFileSync("dist/flags.pack", gzipSync(JSON.stringify(flags), { level: 9 }));

const files = [
  "index.html",
  "atlas.svg",
  "fonts/atlas-kr.woff2",
  "manifest.webmanifest",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "terrain/preview.webp",

  ...readdirSync("dist/assets")
    .filter((file) => /\.(js|css)$|latin-wght-normal-.*\.woff2$/.test(file))
    .sort()
    .map((file) => "assets/" + file),
];
const worker = readFileSync("scripts/worker.js", "utf8");
const digest = createHash("sha256").update(worker);
for (const file of [
  ...files,
  "flags.pack",
  "data/atlas.pack",
  ...["detail", "photos", "terrain"].flatMap((dir) =>
    readdirSync("dist/" + dir)
      .sort()
      .map((name) => dir + "/" + name),
  ),
]) {
  digest.update(file).update(readFileSync("dist/" + file));
}
const id = digest.digest("hex").slice(0, 16);
writeFileSync(
  "dist/sw.js",
  "const version=" +
    JSON.stringify(id) +
    ", files=" +
    JSON.stringify(files) +
    ", sources=" +
    JSON.stringify(sources) +
    ";\n" +
    worker,
);
