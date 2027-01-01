import { geoPath, geoStream, type GeoProjection } from "d3-geo";
import type { Feature } from "geojson";
import type { GeometryObject, Topology } from "topojson-specification";
import { feature } from "topojson-client";
import type { AtlasData } from "../data/load";
import { rad, wrap, type Camera, type Frame } from "./camera";
import type { Extent } from "./tiles";

// d3 streams its drawing operations straight into a Path2D. Supplying a
// fresh path per outline avoids a round trip through a long SVG path string.
export function outlineOf(data: Feature, projection: GeoProjection | null = null) {
  const path = new Path2D();
  geoPath(projection, {
    beginPath() {},
    moveTo: (x, y) => path.moveTo(x, y),
    lineTo: (x, y) => path.lineTo(x, y),
    closePath: () => path.closePath(),
    arc: (x, y, r, a, b, ccw) => path.arc(x, y, r, a, b, ccw),
  })(data);
  return path;
}
const flat = geoPath(null);
function shapeOf(topology: Topology, geometry: GeometryObject, code = String(geometry.id)) {
  let decoded: Feature | undefined;
  let outline: Path2D | undefined;
  const read = () => (decoded ??= feature(topology, geometry) as Feature);
  const [west, south, east, north] = geometry.bbox ?? flat.bounds(read()).flat();
  return {
    geometry,
    code,
    west,
    south,
    east,
    north,
    get data() {
      return read();
    },
    get path() {
      return (outline ??= outlineOf(read()));
    },
    lines: undefined as Float32Array | undefined,
  };
}
type Shape = ReturnType<typeof shapeOf>;

// Store Cartesian unit vectors once. Rotating a border then only takes
// dot products, with no per-point trigonometry or temporary GeoJSON.
function vectors(data: Feature) {
  const a: number[] = [];
  geoStream(data, {
    polygonStart() {},
    polygonEnd() {},
    sphere() {},
    lineStart() {},
    point(lon, lat) {
      const v = Math.cos(lat * rad);
      a.push(v * Math.cos(lon * rad), Math.sin(lat * rad), v * Math.sin(lon * rad));
    },
    lineEnd() {
      a.push(NaN, 0, 0);
    },
  });
  return new Float32Array(a);
}

function intersects(s: Shape, extent: Extent | null) {
  if (!extent) return true;
  if (s.north < extent.south || s.south > extent.north) return false;
  const center = (s.west + s.east) / 2;
  return (
    Math.abs(wrap(center - (extent.west + extent.east) / 2)) <=
    (s.east - s.west + extent.east - extent.west) / 2
  );
}

export class Borders {
  private atlas: AtlasData;
  private base = new Map<string, Shape>();
  private overview = new Map<string, Shape>();
  revision = 0;
  private detail = new Map<string, Shape>();
  private requests = new Map<string, AbortController>();
  private failures = new Map<string, number>();
  private update: () => void;
  private hitTest: CanvasRenderingContext2D;
  private displayed: Map<string, Shape>;
  private lastFlat?: { shapes: Shape[]; path: Path2D };
  constructor(atlas: AtlasData, update: () => void, previous?: Borders) {
    this.atlas = atlas;
    this.update = update;
    this.hitTest = previous?.hitTest ?? document.createElement("canvas").getContext("2d")!;
    // Reuse decoded paths and globe vectors only for identical shapes in
    // the same arc table. Do not retain old renderers or unrelated books.
    const reuse = previous?.atlas.borders.arcs === atlas.borders.arcs ? previous.base : undefined;
    for (const g of atlas.borders.objects.countries.geometries) {
      const id = String(g.id),
        prior = reuse?.get(id);
      this.base.set(id, prior?.geometry === g ? prior : shapeOf(atlas.borders, g));
    }
    if (atlas.overview === atlas.borders) this.overview = this.base;
    else
      for (const g of atlas.overview.objects.countries.geometries)
        this.overview.set(String(g.id), shapeOf(atlas.overview, g));
    this.displayed = this.base;
  }
  // The year and names can change without changing any arcs. Picking
  // must nevertheless return the new historical record for each ID.
  reuse(atlas: AtlasData) {
    if (atlas.borders !== this.atlas.borders || atlas.overview !== this.atlas.overview) return false;
    this.atlas = atlas;
    return true;
  }
  dispose() {
    this.requests.forEach((r) => r.abort());
  }
  private async load(id: string) {
    if (
      !navigator.onLine ||
      this.detail.has(id) ||
      this.requests.has(id) ||
      (this.failures.get(id) ?? 0) > Date.now()
    )
      return;
    const req = new AbortController();
    this.requests.set(id, req);
    try {
      const r = await fetch(import.meta.env.BASE_URL + "detail/" + id + ".json", {
        signal: req.signal,
      });
      if (!r.ok) throw new Error("border");
      const topo: Topology<{ border: GeometryObject }> = await r.json();
      if (req.signal.aborted) return;
      this.detail.set(id, shapeOf(topo, topo.objects.border, id));
      this.revision++;
      if (this.detail.size > 18) this.detail.delete(this.detail.keys().next().value!);
      this.update();
    } catch {
      if (!req.signal.aborted) this.failures.set(id, Date.now() + 60000);
    } finally {
      this.requests.delete(id);
    }
  }

  prepare(extent: Extent | null, active: string | undefined, moving: boolean, density: number) {
    if (!moving && !this.atlas.year) {
      const ids = new Set<string>();
      if (active) ids.add(active);
      if (extent && density > 64) {
        // At close range, use the same detailed line on both sides of a
        // border even if a neighbour's center falls outside the viewport.
        if (active && density >= 120) {
          for (const id of this.atlas.catalog.byCode.get(active)?.borders ?? []) {
            if (ids.size >= 5) break;
            const shape = this.base.get(id);
            if (shape && intersects(shape, extent)) ids.add(id);
          }
        }
        const lon = (extent.east + extent.west) / 2,
          lat = (extent.south + extent.north) / 2;
        for (const c of this.atlas.catalog.countries) {
          if (ids.size >= 5) break;
          if (
            Math.abs(wrap(c.center[0] - lon)) <= (extent.east - extent.west) / 2 &&
            Math.abs(c.center[1] - lat) <= (extent.north - extent.south) / 2
          )
            ids.add(c.code);
        }
      }
      for (const [id, request] of this.requests) if (!ids.has(id)) request.abort();
      for (const id of ids) {
        const s = this.detail.get(id);
        if (s) {
          this.detail.delete(id);
          this.detail.set(id, s);
        } else void this.load(id);
      }
    }
  }

  visible(extent: Extent | null, active: string | undefined, moving: boolean, density: number) {
    const shapes: Shape[] = [];
    const displayed = new Map<string, Shape>();
    const level = moving && density < 80 ? this.overview : this.base;
    for (const [id, s] of level) {
      const shape =
        (!moving || density >= 90) && (active === id || density > 30) ? (this.detail.get(id) ?? s) : s;
      if (!intersects(shape, extent)) continue;
      displayed.set(id, shape);
      shapes.push(shape);
    }
    this.displayed = displayed;
    return shapes;
  }

  get(id: string, source: "displayed" | "base" = "displayed") {
    return (source === "base" ? this.base : this.displayed).get(id);
  }
  pick([lon, lat]: number[]) {
    for (const [id, s] of this.displayed) {
      if (lon < s.west || lon > s.east || lat < s.south || lat > s.north) continue;
      if (this.hitTest.isPointInPath(s.path, lon, lat, "evenodd"))
        return this.atlas.catalog.byCode.get(id);
    }
  }
  flat(shapes: Shape[]) {
    const cached = this.lastFlat;
    if (
      cached &&
      cached.shapes.length === shapes.length &&
      shapes.every((s, i) => cached.shapes[i] === s)
    )
      return cached.path;
    const path = new Path2D();
    for (const s of shapes) path.addPath(s.path);
    this.lastFlat = { shapes, path };
    return path;
  }
  // Equirectangular ink, used only for small-scale globe gestures. The
  // actual globe mesh handles rotation, clipping and the date line.
  paintGlobe(ctx: CanvasRenderingContext2D, fills: ReadonlyMap<string, string>) {
    const scale = ctx.canvas.width / 360;
    ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
    ctx.scale(scale, -scale);
    ctx.globalAlpha = 0.61;
    const edges = new Path2D();
    for (const shape of this.base.values()) {
      ctx.fillStyle = fills.get(shape.code) ?? "#aebfc0";
      ctx.fill(shape.path, "evenodd");
      edges.addPath(shape.path);
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.35 / scale;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#678a88";
    ctx.stroke(edges);
  }
  trace(
    ctx: CanvasRenderingContext2D,
    c: Camera,
    f: Frame,
    shapes: Shape[],
    moving: boolean,
    clip?: (shape: Feature) => void,
  ) {
    const cl = Math.cos(c.lat * rad),
      sl = Math.sin(c.lat * rad),
      co = Math.cos(c.lon * rad),
      so = Math.sin(c.lon * rad);
    const r = c.scale;
    const tolerance = moving ? 1.8 : 0.55;
    ctx.beginPath();
    for (const s of shapes) {
      const v = (s.lines ??= vectors(s.data));
      // Fills crossing the horizon need spherical clipping and a curved closing
      // edge. Fully visible polygons can use the same fast path as the borders.
      if (clip) {
        let front = false,
          back = false;
        for (let i = 0; i < v.length; i += 3) {
          if (Number.isNaN(v[i])) continue;
          if ((v[i] * co + v[i + 2] * so) * cl + v[i + 1] * sl > 0) front = true;
          else back = true;
          if (front && back) break;
        }
        if (!front) continue;
        if (back) {
          clip(s.data);
          continue;
        }
      }
      let draw = false,
        start = 0,
        x0 = 0,
        y0 = 0;
      for (let i = 0; i < v.length; i += 3) {
        const end = Number.isNaN(v[i]);
        const j = end ? start : i;
        const front = v[j] * co + v[j + 2] * so;
        if (front * cl + v[j + 1] * sl > 0) {
          const x = f.x + (v[j + 2] * co - v[j] * so) * r;
          const y = f.y - (v[j + 1] * cl - front * sl) * r;
          if (!draw) ctx.moveTo(x, y);
          else if (end || Math.abs(x - x0) + Math.abs(y - y0) > tolerance) ctx.lineTo(x, y);
          else continue;
          x0 = x;
          y0 = y;
          draw = true;
        } else draw = false;
        if (end) {
          draw = false;
          start = i + 3;
        }
      }
    }
  }
}
