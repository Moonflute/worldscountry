import { geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import type { Coordinates, Country } from "../data/catalog";
import type { AtlasData } from "../data/load";
import { clamp, longitudeScale, rad, wrap, type Camera, type Frame, type Mode } from "./camera";
import { labels, type LabelArea } from "./labels";
import { Terrain } from "./terrain";

const graticule = geoGraticule10();

export interface MapPreferences {
  terrain: boolean;
  names: boolean;
  grid: boolean;
}

export class Renderer {
  lateral = false;
  private terrain: Terrain;
  private atlas: AtlasData;
  private shapes = new Map<string, Path2D>();
  private all = new Path2D();
  private simple: Path2D;
  private ctx: CanvasRenderingContext2D;
  private hitTest = document.createElement("canvas").getContext("2d")!;
  private names: LabelArea[] = [];
  private project: (point: Coordinates) => Coordinates | null = () => null;
  private invert: (point: Coordinates) => Coordinates | null = () => null;

  constructor(canvas: HTMLCanvasElement, atlas: AtlasData, update: () => void) {
    this.ctx = canvas.getContext("2d")!;
    this.atlas = atlas;
    this.terrain = new Terrain(update);
    const path = geoPath(null).digits(5);
    this.simple = new Path2D(path(atlas.overview) ?? "");
    for (const [id, country] of atlas.borders) {
      const shape = new Path2D(path(country) ?? "");
      this.shapes.set(id, shape);
      this.all.addPath(shape);
    }
  }

  pick(x: number, y: number) {
    const label = this.names.find((b) => Math.abs(b.x - x) < b.w / 2 && Math.abs(b.y - y) < b.h / 2);
    if (label?.country) return label.country;
    const point = this.invert([x, y]);
    if (!point) return;
    for (const [id, shape] of this.shapes) {
      if (this.hitTest.isPointInPath(shape, point[0], point[1], "evenodd"))
        return this.atlas.catalog.byCode.get(id);
    }
  }

  private emphasize(shape: Path2D, scale: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = "rgba(0,177,143,.66)";
    ctx.fill(shape, "evenodd");
    ctx.lineWidth = 5.25 / scale;
    ctx.strokeStyle = "rgba(249,255,251,.97)";
    ctx.stroke(shape);
    ctx.lineWidth = 2.65 / scale;
    ctx.strokeStyle = "#007966";
    ctx.stroke(shape);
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
    const dx = longitudeScale(c),
      dy = c.scale;
    const areas = moving && dy < 80 ? this.simple : this.all;
    this.project = ([lon, lat]) => [f.x + wrap(lon - c.lon) * dx, f.y - (lat - c.lat) * dy];
    this.invert = ([x, y]) => [wrap(c.lon + (x - f.x) / dx), c.lat - (y - f.y) / dy];

    ctx.fillStyle = "#c6e3ed";
    ctx.fillRect(0, 0, f.width, f.height);
    if (prefs.terrain) this.terrain.drawMap(ctx, f, c, moving);
    const flatOpacity = prefs.terrain ? clamp((c.scale - 75) / 150, 0, 1) : 1;

    for (let i = -1; i <= 1; i++) {
      const tx = f.x + (i * 360 - c.lon) * dx;
      if (tx + 180 * dx < 0 || tx - 180 * dx > f.width) continue;
      ctx.save();
      ctx.translate(tx, f.y + c.lat * dy);
      ctx.scale(dx, -dy);
      if (flatOpacity > 0) {
        ctx.fillStyle = "rgba(198,227,237," + flatOpacity + ")";
        ctx.fillRect(-180, -90, 360, 180);
      }
      ctx.fillStyle = "rgba(226,235,213," + Math.max(0.13, flatOpacity) + ")";
      ctx.fill(areas);
      ctx.lineWidth = 1.85 / dy;
      ctx.strokeStyle = "#ffffffcc";
      ctx.stroke(areas);
      ctx.lineWidth = 0.85 / dy;
      ctx.strokeStyle = "#829c8e";
      ctx.stroke(areas);
      if (prefs.grid) {
        const step = c.scale < 7 ? 30 : c.scale < 25 ? 10 : c.scale < 80 ? 5 : c.scale < 300 ? 2 : 0.5;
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
        ctx.strokeStyle = "rgba(55,114,127,.16)";
        ctx.stroke();
      }
      const selection = active && this.shapes.get(active.code);
      if (selection) this.emphasize(selection, dy);
      ctx.restore();
    }
  }

  private globe(c: Camera, f: Frame, prefs: MapPreferences, active: Country | undefined) {
    const ctx = this.ctx;
    const r = c.scale;
    const projection = geoOrthographic()
      .translate([f.x, f.y])
      .rotate([-c.lon, -c.lat])
      .scale(r)
      .precision(0.4)
      .clipExtent([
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
    ctx.save();
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.clip();
    if (!prefs.terrain) {
      ctx.fillStyle = "#abd6ea";
      ctx.fillRect(0, 0, f.width, f.height);
    }
    const path = geoPath(projection, ctx);
    ctx.beginPath();
    path(this.atlas.overview);
    if (!prefs.terrain) {
      ctx.fillStyle = "#e2ebd5";
      ctx.fill();
    }
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = "rgba(255,255,245,.88)";
    ctx.stroke();
    if (prefs.grid) {
      ctx.beginPath();
      path(graticule);
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = "rgba(249,255,255,.38)";
      ctx.stroke();
    }
    const light = ctx.createRadialGradient(f.x - r * 0.28, f.y - r * 0.32, 0, f.x, f.y, r);
    light.addColorStop(0, "rgba(255,255,240,.16)");
    light.addColorStop(0.6, "rgba(175,220,245,0)");
    light.addColorStop(0.9, "rgba(8,43,75,.24)");
    light.addColorStop(0.98, "rgba(4,44,77,.5)");
    light.addColorStop(1, "rgba(149,231,255,.55)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, f.width, f.height);

    const shape = active && this.atlas.borders.get(active.code);
    if (shape) {
      const outline = geoPath(projection)(shape);
      if (outline) this.emphasize(new Path2D(outline), 1);
    }
    ctx.restore();
  }

  draw(
    mode: Mode,
    c: Camera,
    f: Frame,
    prefs: MapPreferences,
    active: Country | undefined,
    moving: boolean,
  ) {
    const ctx = this.ctx;
    const ratio = Math.min(2, window.devicePixelRatio);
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
    if (mode === "map") this.flat(c, f, prefs, active, moving);
    else {
      if (prefs.terrain) this.terrain.drawGlobe(ctx, f, c, moving);
      this.globe(c, f, prefs, active);
    }
    const p = active ? this.project(active.center) : null;
    // Put the callout beside narrow selections, leaving the border unobstructed.
    this.lateral = !!(
      active &&
      p &&
      mode === "map" &&
      active.name.length <= 5 &&
      (Math.sqrt(active.areaKm2) * density) / 111 < 150 &&
      p[0] + Math.min(f.width * 0.17, 84) + active.name.length * 16 + 53 < f.width
    );
    this.names = prefs.names
      ? labels(
          ctx,
          this.atlas,
          f,
          this.project,
          density,
          active,
          mode === "globe" ? c.scale : undefined,
          this.lateral,
        )
      : [];
    return p;
  }
}
