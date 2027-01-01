import { geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import type { Feature } from "geojson";
import type { Coordinates, Country } from "../data/catalog";
import type { ComparisonView } from "../data/border-time";
import type { AtlasData } from "../data/load";
import { Borders, outlineOf } from "./borders";
import { visibleExtent } from "./tiles";
import { longitudeScale, rad, wrap, type Camera, type Frame, type Mode } from "./camera";
import { labels, type LabelArea } from "./labels";
import { FlatLayer } from "./flat";
import { positionSites, type Pin } from "./sites";
import { Terrain } from "./terrain";

const graticule = geoGraticule10();
const captured = "#079d80",
  remaining = "#f9fbf8",
  otherLand = "#aebfc0";

export interface MapPreferences {
  playing?: boolean;
  comparison?: ComparisonView;
  conquered?: ReadonlySet<string>;
  obscured?: boolean;
  fills?: ReadonlyMap<string, string>;
  reader?: boolean;
  satellite: boolean;
  terrain: boolean;
  names: boolean;
  grid: boolean;
}

export class Renderer {
  lateral = false;
  private terrain: Terrain;
  private atlas: AtlasData;
  private borders: Borders;
  private flatLayer?: FlatLayer;
  private projected?: { camera: Camera; frame: Frame; paths: WeakMap<Feature, Path2D> };
  private light?: HTMLCanvasElement;
  private rivers?: Path2D;
  private ctx: CanvasRenderingContext2D;
  controls: LabelArea[] = [];
  pins: Pin[] = [];
  private names: LabelArea[] = [];
  private project: (point: Coordinates) => Coordinates | null = () => null;
  private invert: (point: Coordinates) => Coordinates | null = () => null;

  constructor(
    canvas: HTMLCanvasElement,
    planet: HTMLCanvasElement,
    atlas: AtlasData,
    update: () => void,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.atlas = atlas;
    this.terrain = new Terrain(planet, update);
    this.borders = new Borders(atlas, update);
  }

  setAtlas(atlas: AtlasData, update: () => void) {
    if (this.atlas === atlas) return false;
    if (!this.borders.reuse(atlas)) {
      this.borders.dispose();
      this.borders = new Borders(atlas, update, this.borders);
      // Repaint into the existing buffer instead of allocating a new
      // full-resolution canvas at every historical border change.
      this.flatLayer?.invalidate();
    }
    this.rivers = undefined;
    this.atlas = atlas;
    return true;
  }

  dispose() {
    this.terrain.dispose();
    this.borders.dispose();
  }

  // Selection should work even when the country is off-screen. A detail
  // download must not change the target scale on a subsequent reset.
  selectionOutline(code: string) {
    return this.borders.get(code, "base")?.data.geometry;
  }

  pick(x: number, y: number) {
    const label = this.names.find((b) => Math.abs(b.x - x) < b.w / 2 && Math.abs(b.y - y) < b.h / 2);
    if (label?.country) return label.country;
    const point = this.invert([x, y]);
    if (!point) return;
    return this.borders.pick(point);
  }

  private emphasize(
    ctx: CanvasRenderingContext2D,
    shape: Path2D,
    scale: number,
    density: number,
    area: number,
    f: Frame,
    prefs: MapPreferences,
  ) {
    ctx.save();
    // Keep streets and terrain legible when the selection fills the viewport.
    const coverage = (area * (density / 111) ** 2) / (f.availableWidth * f.availableHeight);
    ctx.fillStyle = "rgba(0,177,143," + Math.max(0.08, 0.66 / (1 + coverage)) + ")";
    if (prefs.reader)
      ctx.fillStyle =
        "rgba(216,75,36," +
        (prefs.fills && !this.atlas.year ? 0 : Math.max(0.12, 0.72 / (1 + coverage * 4))) +
        ")";
    ctx.fill(shape, "evenodd");
    ctx.lineWidth = 5.25 / scale;
    ctx.strokeStyle = "rgba(249,255,251,.97)";
    ctx.stroke(shape);
    ctx.lineWidth = 2.65 / scale;
    ctx.strokeStyle = prefs.reader ? "#b5351d" : "#007966";
    ctx.stroke(shape);
    ctx.restore();
  }

  private water(ctx: CanvasRenderingContext2D, path: Path2D, scale: number) {
    ctx.save();
    ctx.strokeStyle = "#ffffff93";
    ctx.lineWidth = 3.4 / scale;
    ctx.stroke(path);
    ctx.strokeStyle = "#287ba4";
    ctx.lineWidth = 1.65 / scale;
    ctx.stroke(path);
    ctx.restore();
  }

  private flat(
    c: Camera,
    f: Frame,
    prefs: MapPreferences,
    active: Country | undefined,
    moving: boolean,
  ) {
    const ctx = this.ctx;
    this.projected = undefined;
    const dx = longitudeScale(c),
      dy = c.scale;
    this.borders.prepare(visibleExtent(c, f, "map"), active?.code, moving, dy);
    this.project = ([lon, lat]) => [f.x + wrap(lon - c.lon) * dx, f.y - (lat - c.lat) * dy];
    this.invert = ([x, y]) => [wrap(c.lon + (x - f.x) / dx), c.lat - (y - f.y) / dy];

    const satellite = prefs.terrain && prefs.satellite;
    if (prefs.terrain)
      this.terrain.drawMap(ctx, f, c, moving, satellite ? "satellite" : "terrain", !!this.atlas.year);
    else {
      ctx.fillStyle = this.atlas.year ? "#c4dbe0" : prefs.conquered ? "#cce6ef" : "#d3e4e9";
      ctx.fillRect(0, 0, f.width, f.height);
    }

    this.flatLayer ??= new FlatLayer();
    this.flatLayer.draw(
      ctx,
      c,
      {
        frame: f,
        prefs,
        active: active?.code,
        moving,
        ratio: ctx.getTransform().a,
        revision: this.borders.revision,
      },
      (ctx, { extent }) => {
        const shapes = this.borders.visible(extent, active?.code, moving, dy);
        const areas = this.borders.flat(shapes);
        for (let i = -1; i <= 1; i++) {
          if (i * 360 + 180 <= extent.west || i * 360 - 180 >= extent.east) continue;
          ctx.save();
          ctx.translate(i * 360, 0);
          if (prefs.fills) {
            if (this.atlas.year) ctx.globalAlpha = 0.55;
            for (const s of shapes) {
              ctx.fillStyle = prefs.fills.get(s.code) ?? otherLand;
              ctx.fill(s.path, "evenodd");
            }
            ctx.globalAlpha = 1;
          } else if (!prefs.terrain) {
            ctx.fillStyle = prefs.conquered ? remaining : "#e2ebd5";
            ctx.fill(areas);
            if (prefs.conquered) {
              for (const shape of shapes) {
                if (prefs.conquered.has(shape.code)) ctx.fillStyle = captured;
                else if (!this.atlas.catalog.byCode.get(shape.code)?.unMember)
                  ctx.fillStyle = otherLand;
                else continue;
                ctx.fill(shape.path, "evenodd");
              }
            }
          }
          if (prefs.reader && prefs.terrain && !satellite && !this.atlas.year) {
            ctx.fillStyle = "#fff2d33d";
            ctx.fill(areas);
          }
          const stroke = prefs.fills && dy < 5 ? Math.max(0.42, dy / 5) : 1;
          // On a rapidly changing overview, stroke the exact geometry once.
          // Thick double strokes on tens of thousands of tiny coastline
          // segments dominate raster time. Restore the casing on pause.
          const overview = this.atlas.year && prefs.playing && dy < 16;
          if (!overview) {
            ctx.lineWidth = ((prefs.reader ? 2.25 : 1.95) * stroke) / dy;
            ctx.strokeStyle = satellite ? "#16302d99" : "#ffffffe8";
            ctx.stroke(areas);
          }
          const line = (0.9 * stroke) / dy;
          ctx.lineWidth = overview ? Math.min(line, 0.98 / Math.abs(ctx.getTransform().d)) : line;
          ctx.strokeStyle = satellite ? "#fcfff8e5" : prefs.reader ? "#646454" : "#677f79";
          ctx.stroke(areas);
          if (prefs.grid) {
            const step =
              c.scale < 7 ? 30 : c.scale < 25 ? 10 : c.scale < 80 ? 5 : c.scale < 300 ? 2 : 0.5;
            ctx.beginPath();
            for (let lon = -180; lon <= 180; lon += step) {
              ctx.moveTo(lon, -90);
              ctx.lineTo(lon, 90);
            }
            for (let lat = -90; lat <= 90; lat += step) {
              ctx.moveTo(-180, lat);
              ctx.lineTo(180, lat);
            }
            ctx.lineWidth = 0.8 / dy;
            ctx.strokeStyle = satellite ? "rgba(220,241,255,.2)" : "rgba(55,114,127,.16)";
            ctx.stroke();
          }
          const selection = active && this.borders.get(active.code)?.path;
          if (selection && active) this.emphasize(ctx, selection, dy, dy, active.areaKm2, f, prefs);
          if (this.atlas.rivers && dy >= 7)
            this.water(ctx, (this.rivers ??= outlineOf(this.atlas.rivers)), dy);
          ctx.restore();
        }
      },
    );
  }

  private globe(
    c: Camera,
    f: Frame,
    prefs: MapPreferences,
    active: Country | undefined,
    moving: boolean,
  ) {
    const ctx = this.ctx;
    const gpu =
      prefs.terrain &&
      this.terrain.drawGlobe(
        ctx,
        f,
        c,
        moving,
        prefs.satellite ? "satellite" : "terrain",
        prefs.grid,
        !!this.atlas.year,
        // The extra 2K drag texture is useful only once the year is stable.
        this.atlas.year && !prefs.playing ? this.borders : undefined,
        prefs.fills,
      );
    const r = c.scale;
    const projection = geoOrthographic()
      .translate([f.x, f.y])
      .rotate([-c.lon, -c.lat])
      .scale(r)
      .precision(moving ? 1.4 : 0.4);
    if (r > Math.min(f.x, f.width - f.x, f.y, f.height - f.y))
      projection.clipExtent([
        [0, 0],
        [f.width, f.height],
      ]);
    const [cl, sl] = [Math.cos(c.lat * rad), Math.sin(c.lat * rad)];
    this.project = (p) => {
      if (sl * Math.sin(p[1] * rad) + cl * Math.cos(p[1] * rad) * Math.cos((p[0] - c.lon) * rad) < 0)
        return null;
      return projection(p);
    };
    this.invert = (p) => (Math.hypot(p[0] - f.x, p[1] - f.y) > r ? null : projection.invert!(p));
    this.flatLayer = undefined;
    const extent = visibleExtent(c, f, "globe");
    this.borders.prepare(extent, active?.code, moving, r * rad);
    const shapes = this.borders.visible(extent, active?.code, moving, r * rad);
    ctx.save();
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.clip();
    if (!prefs.terrain) {
      ctx.fillStyle = "#abd6ea";
      ctx.fillRect(0, 0, f.width, f.height);
    }
    const path = geoPath(projection, ctx);
    // Each book shares identical features across revisions. Reproject only
    // edited shapes while the camera is still. Weak keys let old books go.
    const prior = this.projected;
    if (!prefs.playing || moving || !this.atlas.year) this.projected = undefined;
    else if (prior?.camera !== c || prior.frame.width !== f.width || prior.frame.height !== f.height)
      this.projected = { camera: c, frame: f, paths: new WeakMap() };
    const paths = this.projected?.paths;
    function projected(shape: Feature) {
      const cached = paths?.get(shape);
      if (cached) return cached;
      const result = outlineOf(shape, projection);
      paths?.set(shape, result);
      return result;
    }
    ctx.lineWidth = moving ? 1 / ctx.getTransform().a : 0.95;
    if (moving) ctx.lineJoin = "bevel";
    ctx.strokeStyle = prefs.conquered || prefs.fills ? "#678a88" : "rgba(255,255,245,.88)";
    if (gpu === "political") {
      // The globe texture already includes the current fills and outlines.
    } else if (prefs.terrain && !prefs.fills) {
      this.borders.trace(ctx, c, f, shapes, moving);
      ctx.stroke();
    } else if (prefs.conquered || prefs.fills) {
      // Project once per visible shape, grouped by color.
      const groups = new Map<string, typeof shapes>();
      for (const shape of shapes) {
        const color =
          prefs.fills?.get(shape.code) ??
          (prefs.conquered?.has(shape.code)
            ? captured
            : this.atlas.catalog.byCode.get(shape.code)?.unMember
              ? remaining
              : otherLand);
        let group = groups.get(color);
        if (!group) groups.set(color, (group = []));
        group.push(shape);
      }
      groups.forEach((group, color) => {
        let combined: Path2D | undefined;
        if (paths) {
          combined = new Path2D();
          for (const s of group) combined.addPath(projected(s.data));
        } else if (moving && r < 2000) this.borders.trace(ctx, c, f, group, moving, path);
        else {
          ctx.beginPath();
          for (const s of group) path(s.data);
        }
        ctx.fillStyle = color;
        if (this.atlas.year) ctx.globalAlpha = 0.61;
        if (combined) ctx.fill(combined);
        else ctx.fill();
        ctx.globalAlpha = 1;
        if (combined) ctx.stroke(combined);
        else ctx.stroke();
      });
    } else {
      if (moving && r < 2000) this.borders.trace(ctx, c, f, shapes, moving, path);
      else {
        ctx.beginPath();
        for (const shape of shapes) path(shape.data);
      }
      ctx.fillStyle = "#e2ebd5";
      ctx.fill();
      ctx.stroke();
    }
    if (prefs.grid && !gpu) {
      ctx.beginPath();
      path(graticule);
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = "rgba(249,255,255,.38)";
      ctx.stroke();
    }
    ctx.restore();
    // Lighting is independent of rotation. Scale one cached disk with a
    // transparent halo instead of painting two gradients for each frame.
    this.light ??= lighting();
    const size = r * 1.08;
    ctx.drawImage(this.light, f.x - size, f.y - size, size * 2, size * 2);

    const shape = active && this.borders.get(active.code)?.data;
    if (shape && active) this.emphasize(ctx, projected(shape), 1, r * rad, active.areaKm2, f, prefs);
    if (this.atlas.rivers && r * rad >= 7) this.water(ctx, outlineOf(this.atlas.rivers, projection), 1);
  }

  draw(
    mode: Mode,
    c: Camera,
    f: Frame,
    prefs: MapPreferences,
    active: Country | undefined,
    moving: boolean,
  ) {
    if (f.width < 1 || f.height < 1) return null;
    const ctx = this.ctx;
    const ratio = prefs.obscured
      ? 0.5
      : Math.min(
          moving ? (mode === "globe" ? 1 : 1.5) : 3,
          window.devicePixelRatio,
          Math.sqrt((moving ? (mode === "globe" ? 630000 : 1100000) : 6200000) / (f.width * f.height)),
        );
    const { canvas } = ctx;
    const width = Math.round(f.width * ratio),
      height = Math.round(f.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, f.width, f.height);
    ctx.lineJoin = "round";
    const density = mode === "map" ? c.scale : c.scale * rad;
    if (!prefs.terrain) this.terrain.hide();
    moving ||= !!prefs.obscured;
    if (mode === "map") this.flat(c, f, prefs, active, moving);
    else this.globe(c, f, prefs, active, moving);
    const p = active ? this.project(active.center) : null;
    // Put the callout beside narrow selections, leaving the border unobstructed.
    this.lateral = !!(
      active &&
      p &&
      active.name.length <= 5 &&
      (prefs.reader || !(f.width <= 740 && f.height < 710 && f.height > 550)) &&
      (Math.sqrt(active.areaKm2) * density) / 111 < 150 &&
      p[0] +
        (prefs.reader && f.width <= 740
          ? f.width * (f.width <= 365 ? 0.08 : 0.12) + active.name.length * 13 + 51
          : Math.min(f.width * 0.17, 84) + active.name.length * 16 + 53) <
        f.width - (f.width <= 740 ? 52 : 72)
    );
    this.names = prefs.names || this.pins.length ? this.controls.slice() : [];
    if (this.pins.length) positionSites(this.pins, this.project, f, this.names, p, this.lateral);
    if (prefs.comparison) {
      const { point, owner, earlier } = prefs.comparison;
      const xy = this.project(point);
      if (xy) {
        const [x, y] = xy;
        this.names.push({ x, y, w: 16, h: 16, country: owner });
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, 2 * Math.PI);
        ctx.fillStyle = earlier ? "#a8481d" : "#005e56";
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    if (prefs.conquered?.size) {
      // Keep small islands and city-states visible at world scale.
      const radius = Math.min(3.4, 1.8 + density * 0.4);
      ctx.beginPath();
      for (const code of prefs.conquered) {
        const country = this.atlas.catalog.byCode.get(code);
        if (!country || Math.sqrt(country.areaKm2) * density > 300) continue;
        const point = this.project(country.center);
        if (!point || point[0] < 0 || point[0] > f.width || point[1] < 0 || point[1] > f.height)
          continue;
        this.names.push({ x: point[0], y: point[1], w: 10, h: 10, country });
        ctx.moveTo(point[0] + radius, point[1]);
        ctx.arc(point[0], point[1], radius, 0, 2 * Math.PI);
      }
      ctx.fillStyle = captured;
      ctx.fill();
      ctx.lineWidth = radius * 0.36;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
    if (prefs.names)
      this.names = labels(
        ctx,
        this.atlas,
        f,
        this.project,
        density,
        active,
        mode === "globe" ? c.scale : undefined,
        this.lateral,
        prefs.terrain && prefs.satellite,
        this.names,
      );
    return p;
  }
}

function lighting() {
  const canvas = document.createElement("canvas");
  const r = 500,
    mid = 540;
  canvas.width = canvas.height = mid * 2;
  const ctx = canvas.getContext("2d")!;
  const halo = ctx.createRadialGradient(mid, mid, r - 1, mid, mid, mid);
  halo.addColorStop(0, "rgba(94,192,255,0)");
  halo.addColorStop(0.05, "rgba(89,184,255,.5)");
  halo.addColorStop(0.35, "rgba(75,168,249,.15)");
  halo.addColorStop(1, "rgba(70,166,249,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, mid * 2, mid * 2);
  const light = ctx.createRadialGradient(mid - r * 0.28, mid - r * 0.32, 0, mid, mid, r);
  light.addColorStop(0, "rgba(255,255,240,.16)");
  light.addColorStop(0.6, "rgba(175,220,245,0)");
  light.addColorStop(0.9, "rgba(8,43,75,.24)");
  light.addColorStop(0.98, "rgba(4,44,77,.5)");
  light.addColorStop(1, "rgba(149,231,255,.55)");
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(mid, mid, r, 0, 2 * Math.PI);
  ctx.fill();
  return canvas;
}
