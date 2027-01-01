import type { HistoryLayer } from "./load-era.ts";
import type { Coordinates } from "./catalog.ts";
import type { MultiPolygon } from "topojson-specification";

type Profile = Pick<HistoryLayer["entries"][string], "name" | "english">;
type Revision = [
  code: string,
  source: 0 | 1 | 2,
  x: number,
  y: number,
  span: number,
  links: string[],
  area: number,
  bounds: [number, number, number, number],
  rings: number[][][],
];
export interface BorderBook {
  year: number;
  entries: Record<string, Omit<HistoryLayer["entries"][string], "links">>;
  extra: Record<string, Profile>;
  variants: Revision[];
  frames: [year: number, ids: number[]][];
  arcs: string[];
}

function unpack(line: string) {
  // Delta pairs, signed 5-bit variable length integers. The scale is in
  // the TopoJSON transform so geometry consumers need no custom code.
  const points: Coordinates[] = [];
  let i = 0;
  function value() {
    let n = 0,
      bits = 0,
      c: number;
    do {
      c = line.charCodeAt(i++) - 63;
      n |= (c & 31) << bits;
      bits += 5;
    } while (c >= 32);
    return n & 1 ? ~(n >>> 1) : n >>> 1;
  }
  while (i < line.length) points.push([value(), value()]);
  return points;
}

// A book is one static request. Frames share immutable shapes and a lazily
// decoded arc table. At most two assembled frames are kept for comparison.
export function openBook(data: BorderBook) {
  const { frames, variants, year } = data;
  const arcs: number[][][] = new Array(data.arcs.length);
  const geometry: MultiPolygon[] = [];
  const cache = new Map<number, HistoryLayer>();

  function getShape(i: number) {
    if (geometry[i]) return geometry[i];
    const [id, , , , , , , bbox, rings] = variants[i];
    for (const polygon of rings)
      for (const ring of polygon)
        for (const ref of ring) {
          const index = ref < 0 ? ~ref : ref;
          arcs[index] ??= unpack(data.arcs[index]);
        }
    return (geometry[i] = { type: "MultiPolygon", id, bbox, arcs: rings });
  }

  return (date: number): HistoryLayer => {
    const position = frames.findLastIndex(([first]) => first <= date);
    const stored = cache.get(position);
    if (stored) return stored;
    const [start, indices] = frames[position];
    const entries: HistoryLayer["entries"] = {};
    const areas: Record<string, number> = {};
    for (const i of indices) {
      const [id, source, x, y, span, links, area] = variants[i];
      const original = data.entries[id];
      const revision = {
        center: [x, y] as Coordinates,
        span,
        links,
        source,
        supplemental: !original,
      };
      entries[id] = {
        ...(original ?? data.extra[id]),
        subject: original?.subject ?? null,
        ...revision,
      };
      areas[id] = area;
    }
    // Keep old citations and deep links readable when the corresponding
    // population has been subsumed into a larger territory in this year.
    for (const [id, info] of Object.entries(data.entries)) {
      if (!entries[id]) entries[id] = { ...info, links: [], unmapped: true };
    }
    const layer: HistoryLayer = {
      year,
      start,
      type: "Topology",
      arcs,
      entries,
      areas,
      transform: { scale: [0.00001, 0.00001], translate: [0, 0] },
      objects: { countries: { type: "GeometryCollection", geometries: indices.map(getShape) } },
    };
    if (cache.size >= 2) cache.delete(cache.keys().next().value!);
    cache.set(position, layer);
    return layer;
  };
}
