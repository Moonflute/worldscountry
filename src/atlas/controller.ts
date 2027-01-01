import type { Coordinates, Country } from "../data/catalog";
import type { AtlasData } from "../data/load";
import {
  clamp,
  frame,
  globeZoom,
  longitudeScale,
  maxScale,
  minScale,
  rad,
  reproject,
  viewFor,
  viewForRegion,
  type RegionView,
  wrap,
  type Camera,
  type Frame,
  type Mode,
} from "./camera";
import { Renderer, type MapPreferences } from "./renderer";

export const defaults: MapPreferences = { terrain: true, satellite: false, names: true, grid: true };
export type Selection = {
  region?: RegionView;
  quiz: boolean;
  country?: Country;
  mode: Mode;
  prefs: MapPreferences;
};
type Pointer = { x: number; y: number };

function gesture(pointers: Map<number, Pointer>) {
  const [p, q] = pointers.values();
  if (!q) return { ...p, distance: 0 };
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, distance: Math.hypot(p.x - q.x, p.y - q.y) };
}

export class Controller {
  private renderer: Renderer;
  private canvas: HTMLCanvasElement;
  private camera: Camera;
  private frame: Frame;
  private selection: Selection;
  private marker: HTMLElement;
  private scaleBar: HTMLElement;
  private missed: () => void;
  private choose: (country: Country) => void;
  private pointers = new Map<number, Pointer>();
  private origin?: Pointer;
  private offset = { x: 0, y: 0 };
  private onMarker = false;
  private onSite?: HTMLButtonElement;
  private animation?: { from: Camera; to: Camera; time: number; duration: number };
  private observer: ResizeObserver;
  private queued = 0;
  private settling = 0;
  private stopped = false;

  constructor(
    canvas: HTMLCanvasElement,
    planet: HTMLCanvasElement,
    marker: HTMLElement,
    scaleBar: HTMLElement,
    atlas: AtlasData,
    selection: Selection,
    choose: (c: Country) => void,
    missed: () => void,
  ) {
    this.canvas = canvas;
    this.choose = choose;
    this.missed = missed;
    this.marker = marker;
    this.scaleBar = scaleBar;
    this.selection = selection;
    this.renderer = new Renderer(canvas, planet, atlas, this.refresh);
    this.frame = this.measure();
    this.camera = this.destination();
    this.observer = new ResizeObserver(() => {
      const next = this.measure();
      if (next.width === this.frame.width && next.height === this.frame.height) return;
      this.frame = next;
      if (this.selection.prefs.playing) this.refresh();
      else this.reset(false);
    });
    this.observer.observe(canvas);
    canvas.addEventListener("wheel", this.wheel, { passive: false });
    marker.addEventListener("wheel", this.wheel, { passive: false });
    canvas.addEventListener("pointerdown", this.down);
    marker.addEventListener("pointerdown", this.down);
    canvas.addEventListener("lostpointercapture", this.up);
    canvas.addEventListener("pointermove", this.drag);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    canvas.addEventListener("keydown", this.key);
    this.refresh();
    document.fonts.ready.then(() => {
      if (!this.stopped) {
        this.measureControls();
        this.refresh();
      }
    });
  }

  dispose() {
    this.stopped = true;
    this.observer.disconnect();
    this.clearSites();
    this.renderer.dispose();
    cancelAnimationFrame(this.queued);
    window.clearTimeout(this.settling);
    this.canvas.removeEventListener("wheel", this.wheel);
    this.marker.removeEventListener("wheel", this.wheel);
    this.canvas.removeEventListener("pointerdown", this.down);
    this.marker.removeEventListener("pointerdown", this.down);
    this.canvas.removeEventListener("lostpointercapture", this.up);
    this.canvas.removeEventListener("pointermove", this.drag);
    this.canvas.removeEventListener("pointerup", this.up);
    this.canvas.removeEventListener("pointercancel", this.up);
    this.canvas.removeEventListener("keydown", this.key);
  }

  // Reserve the actual space occupied by the current layout, including the
  // legend. Avoid querying layout during drag, rotation or zoom frames.
  private clearSites() {
    for (const { node } of this.renderer.pins) {
      node.removeEventListener("pointerdown", this.down);
      node.removeEventListener("wheel", this.wheel);
    }
    this.renderer.pins = [];
  }

  private measureControls() {
    this.clearSites();
    if (this.selection.prefs.reader) {
      for (const node of this.canvas.parentElement!.querySelectorAll<HTMLButtonElement>(".war-site")) {
        node.addEventListener("pointerdown", this.down);
        node.addEventListener("wheel", this.wheel, { passive: false });
        this.renderer.pins.push({
          node,
          point: [Number(node.dataset.lon), Number(node.dataset.lat)],
          width: (node.textContent?.length ?? 0) * 12 + 18,
        });
      }
    }
    const boxes = this.renderer.controls;
    boxes.length = 0;
    if (!this.selection.prefs.names && !this.renderer.pins.length) return;
    const origin = this.canvas.getBoundingClientRect();
    const controls = this.canvas.parentElement!.querySelectorAll(
      ".north,.modes,.compare-note,.period-tag,.war-control,.thematic label,.map-key,.map-info,.controls,.settings-menu",
    );
    for (const el of controls) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      boxes.push({
        x: rect.left - origin.left + rect.width / 2,
        y: rect.top - origin.top + rect.height / 2,
        w: rect.width + 15,
        h: rect.height + 12,
      });
    }
  }
  private measure() {
    this.measureControls();
    return frame(this.canvas.clientWidth, this.canvas.clientHeight, false);
  }

  update(atlas: AtlasData, selection: Selection, refocus: boolean) {
    const switched = this.renderer.setAtlas(atlas, this.refresh);
    // Only explicit navigation requests a new focus. Carry the *live* camera
    // through automatic steps, even on leaving a comparison, losing a country
    // or reaching today's map (when playback has already stopped).
    const advancing =
      switched &&
      !refocus &&
      this.selection.prefs.reader &&
      selection.prefs.reader &&
      this.selection.mode === selection.mode;
    // Preserve a manually panned overview or close-up between calendar years.
    // The relief, GPU textures and projection live as long as the map canvas.
    const keepCamera =
      switched &&
      atlas.year &&
      (this.selection.country?.code === selection.country?.code ||
        this.selection.country?.name === selection.country?.name);
    const changedCountry = this.selection.country !== selection.country;
    // Closing a comparison should keep its viewport available for exploration.
    const leavingComparison =
      this.selection.prefs.comparison &&
      !selection.region &&
      !selection.country &&
      !switched &&
      !selection.quiz &&
      selection.mode === this.selection.mode;
    const switchProjection = this.selection.mode !== selection.mode;
    const changedMode =
      switchProjection ||
      this.selection.quiz !== selection.quiz ||
      this.selection.prefs.obscured !== selection.prefs.obscured ||
      !!this.selection.prefs.conquered !== !!selection.prefs.conquered ||
      this.selection.region !== selection.region;
    this.selection = selection;
    this.frame = this.measure();
    if (switchProjection && selection.prefs.playing)
      return this.moveTo(reproject(this.camera, selection.mode, this.frame), 0);
    if (
      !advancing &&
      !leavingComparison &&
      (changedMode || (!keepCamera && (changedCountry || refocus)))
    )
      this.reset(!changedMode && !switched);
    else this.refresh();
  }

  private destination(world = false) {
    const { mode, country, region, quiz } = this.selection;
    if (world) return viewFor(mode, this.frame);
    if (country)
      return viewFor(mode, this.frame, country, this.renderer.selectionOutline(country.code));
    if (region) return viewForRegion(mode, this.frame, region);
    const to = viewFor(mode, this.frame);
    if (quiz && mode === "map" && this.frame.height > this.frame.width) {
      to.scale = Math.max(to.scale, this.frame.height / 196);
      to.lat = 9;
    }
    return to;
  }

  reset(animate = true, world = false) {
    const to = this.destination(world);
    this.moveTo(to, animate ? 600 : 0);
  }

  private moveTo(to: Camera, duration: number) {
    if (
      duration &&
      (to.lon !== this.camera.lon || to.lat !== this.camera.lat || to.scale !== this.camera.scale) &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      this.animation = { from: this.camera, to, time: performance.now(), duration };
    } else {
      this.animation = undefined;
      this.camera = to;
    }
    this.refresh();
  }

  private refresh = () => {
    if (!this.stopped && !this.queued) this.queued = requestAnimationFrame(this.draw);
  };

  private draw = (time: number) => {
    this.queued = 0;
    if (this.animation) {
      const { from, to, time: start, duration } = this.animation;
      const t = clamp((time - start) / duration, 0, 1);
      const u = t * t * (3 - 2 * t);
      this.camera = {
        lon: wrap(from.lon + wrap(to.lon - from.lon) * u),
        lat: from.lat + (to.lat - from.lat) * u,
        scale: from.scale * Math.pow(to.scale / from.scale, u),
      };
      if (t >= 1) this.animation = undefined;
      else this.refresh();
    }
    const { country, mode, prefs } = this.selection;
    const moving = !!(this.animation || this.pointers.size || this.settling);
    const p = this.renderer.draw(mode, this.camera, this.frame, prefs, country, moving);
    if (this.marker.hidden !== !p) this.marker.hidden = !p;
    if (p) {
      this.marker.style.transform = "translate(" + p[0] + "px," + p[1] + "px) translate(-50%, -100%)";
      this.marker.classList.toggle("lateral", this.renderer.lateral);
    }
    const kmPerPx =
      mode === "map"
        ? (111.195 * Math.cos(this.camera.lat * rad)) / longitudeScale(this.camera)
        : 6371 / this.camera.scale;
    const target = 90 * kmPerPx;
    const power = 10 ** Math.floor(Math.log10(target));
    const km = (target >= 5 * power ? 5 : target >= 2 * power ? 2 : 1) * power;
    this.scaleBar.style.width = Math.round(km / kmPerPx) + "px";
    const label = km >= 1 ? km + " km" : Math.round(km * 1000) + " m";
    if (this.scaleBar.textContent !== label) this.scaleBar.textContent = label;
  };

  private zoomAt(factor: number, x: number, y: number, animate = false) {
    const { mode } = this.selection;
    const f = this.frame;
    const c = animate && this.animation?.duration === 190 ? this.animation.to : this.camera;
    const to = {
      ...c,
      scale: clamp(c.scale * factor, minScale(mode, f), maxScale(mode)),
    };
    if (mode === "map") {
      to.lon = wrap(c.lon + (x - f.x) * (1 / longitudeScale(c) - 1 / longitudeScale(to)));
      to.lat = clamp(c.lat - (y - f.y) * (1 / c.scale - 1 / to.scale), -85, 85);
    }
    this.moveTo(mode === "globe" ? globeZoom(c, to.scale, x - f.x, y - f.y) : to, animate ? 190 : 0);
  }

  zoom(factor: number) {
    this.zoomAt(factor, this.frame.x, this.frame.y, true);
  }

  private wheel = (event: WheelEvent) => {
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    // Events on the marker or its flag have offsets relative to the overlay.
    const rect = event.currentTarget !== this.canvas ? this.canvas.getBoundingClientRect() : null;
    this.zoomAt(
      Math.exp(-clamp(delta, -300, 300) * 0.0025),
      rect ? event.clientX - rect.left : event.offsetX,
      rect ? event.clientY - rect.top : event.offsetY,
    );
    this.settle();
  };

  private settle() {
    clearTimeout(this.settling);
    this.settling = window.setTimeout(() => {
      this.settling = 0;
      this.refresh();
    }, 100);
  }

  private position(event: PointerEvent) {
    return { x: event.clientX - this.offset.x, y: event.clientY - this.offset.y };
  }

  private down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    // Capture on the map even when the gesture begins over the flag.
    // Use one layout read per gesture instead of offsetX/Y on every move.
    if (!this.pointers.size) {
      const rect = this.canvas.getBoundingClientRect();
      this.offset = { x: rect.left, y: rect.top };
      this.onMarker = event.currentTarget === this.marker;
      this.onSite =
        !this.onMarker && event.currentTarget instanceof HTMLButtonElement
          ? event.currentTarget
          : undefined;
    }
    this.canvas.setPointerCapture(event.pointerId);
    const p = this.position(event);
    this.pointers.set(event.pointerId, p);
    this.origin = this.pointers.size === 1 ? p : undefined;
  };

  private pan(dx: number, dy: number) {
    const c = this.camera;
    const globe = this.selection.mode === "globe";
    const sy = globe ? c.scale * rad : c.scale;
    const sx = globe
      ? sy * Math.max(c.scale > 1800 ? 0.02 : 0.45, Math.cos(c.lat * rad))
      : longitudeScale(c);
    this.moveTo({ ...c, lon: wrap(c.lon - dx / sx), lat: clamp(c.lat + dy / sy, -89, 89) }, 0);
  }

  private drag = (event: PointerEvent) => {
    const old = this.pointers.get(event.pointerId);
    if (!old) return;
    const p = this.position(event);
    if (this.origin && Math.hypot(p.x - this.origin.x, p.y - this.origin.y) < 5) return;
    this.origin = undefined;
    if (this.pointers.size === 1) {
      this.pointers.set(event.pointerId, p);
      this.pan(p.x - old.x, p.y - old.y);
      return;
    }
    const before = gesture(this.pointers);
    this.pointers.set(event.pointerId, p);
    const after = gesture(this.pointers);
    if (before.distance && after.distance)
      this.zoomAt(after.distance / before.distance, after.x, after.y);
    this.pan(after.x - before.x, after.y - before.y);
  };

  private up = (event: PointerEvent) => {
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.origin && event.type === "pointerup") {
      if (this.onSite) this.onSite.click();
      else if (this.onMarker) this.reset();
      else {
        const { x, y } = this.position(event);
        const country = this.renderer.pick(x, y);
        if (country) this.choose(country);
        else if (this.selection.quiz) this.missed();
      }
    }
    this.origin = undefined;
    this.refresh();
  };

  private key = (event: KeyboardEvent) => {
    const steps: Record<string, Coordinates> = {
      ArrowUp: [0, 55],
      ArrowDown: [0, -55],
      ArrowLeft: [55, 0],
      ArrowRight: [-55, 0],
    };
    if (steps[event.key]) {
      this.pan(...steps[event.key]);
      this.settle();
    } else if (["+", "=", "-"].includes(event.key)) this.zoom(event.key === "-" ? 0.7 : 1.45);
    else if (event.key === "Home") this.reset();
    else if (event.key === "Enter") {
      const country = this.renderer.pick(this.frame.x, this.frame.y);
      if (country) this.choose(country);
      else if (this.selection.quiz) this.missed();
    } else return;
    event.preventDefault();
  };
}
