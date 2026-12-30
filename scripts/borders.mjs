// Usage: node scripts/borders.mjs path/to/ne_10m_admin_0_map_units.shp
// Requires the Mapshaper CLI on PATH. Only selected countries are fetched by the app.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const countries = Object.values(JSON.parse(readFileSync("public/data/countries.json", "utf8")));
const codes = new Set(countries.map((c) => c.code));
const source = process.argv[2];
if (!source) throw new Error("Provide Natural Earth's Admin 0 Map Units shapefile.");
const id =
  'id=ADM0_A3=="UMI" ? "UMI" : GU_A3=="NJM" ? "SJM" : ADM0_A3=="KOS" ? "XKX" : ADM0_A3=="CYN" ? "CYP" : ADM0_A3=="SOL" ? "SOM" : ISO_A3_EH != "-99" ? ISO_A3_EH : ADM0_A3';
const output = execFileSync(
  "mapshaper",
  [
    source,
    "-filter",
    'TYPE!="Overlay"',
    "-each",
    id,
    "-dissolve",
    "id",
    "-rename-layers",
    "countries",
    "-o",
    "format=topojson",
    "id-field=id",
    "quantization=10000000",
    "-",
  ],
  { maxBuffer: 32 * 1024 * 1024 },
);
const { objects, arcs, transform } = JSON.parse(output);
mkdirSync("public/detail", { recursive: true });
for (const geometry of objects.countries.geometries) {
  if (!codes.delete(geometry.id)) continue;
  // TopoJSON uses bitwise complements to reference reversed arcs.
  const indices = new Map();
  function remap(i) {
    if (Array.isArray(i)) return i.map(remap);
    const key = i < 0 ? ~i : i;
    if (!indices.has(key)) indices.set(key, indices.size);
    return i < 0 ? ~indices.get(key) : indices.get(key);
  }
  const border = { ...geometry, arcs: remap(geometry.arcs) };
  const record = {
    type: "Topology",
    transform,
    objects: { border },
    arcs: [...indices.keys()].map((i) => arcs[i]),
  };
  writeFileSync("public/detail/" + geometry.id + ".json", JSON.stringify(record));
}
if (codes.size) throw new Error("Missing country codes: " + [...codes].join(", "));
