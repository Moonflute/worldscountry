import type { AtlasData } from "../data/load";
import type { Coordinates, Country } from "../data/catalog";
import { rad, type Frame } from "./camera";

type Position = (point: Coordinates) => Coordinates | null;
export type LabelArea = { x: number; y: number; w: number; h: number; country?: Country };

const seas: [string, number, number, number][] = [
  ["태평양", 153, 24, 5],
  ["태평양", -143, -12, 3],
  ["북태평양", -161, 32, 5],
  ["대서양", -37, 18, 4],
  ["남대서양", -15, -33, 7],
  ["인도양", 76, -18, 3],
  ["북극해", 45, 81, 5],
  ["동해", 134.3, 39.4, 17],
  ["서해", 123.9, 35.5, 24],
  ["동중국해", 126, 28, 16],
  ["북태평양", 145.8, 30.3, 18],
  ["오호츠크해", 150, 54, 14],
  ["남중국해", 114, 14, 15],
  ["필리핀해", 134, 20, 16],
  ["벵골만", 88, 14, 20],
  ["아라비아해", 65, 15, 14],
  ["지중해", 18.2, 35.6, 19],
  ["북해", 3, 57, 26],
  ["흑해", 34.8, 43.3, 23],
  ["발트해", 19, 58.8, 30],
  ["카리브해", -74, 15, 16],
  ["멕시코만", -90, 25, 16],
  ["산호해", 156, -17, 14],
  ["태즈먼해", 161, -40, 14],
  ["베링해", -177, 57, 13],
  ["마다가스카르 해협", 41, -16, 27],
  ["페르시아만", 52, 26.8, 34],
];

// Alternate label locations keep large states identifiable in regional views.
const regional: [string, number, number][] = [
  ["CHN", 115.2, 35.35],
  ["CHN", 109, 26],
  ["RUS", 134.3, 44.7],
  ["RUS", 87, 59],
  ["RUS", 38, 57],
  ["USA", -83, 37],
  ["USA", -115, 40],
  ["USA", -153, 65],
  ["CAN", -79, 51],
  ["CAN", -125, 59],
  ["AUS", 145, -25],
  ["BRA", -47, -16],
  ["IND", 77.4, 15],
  ["JPN", 141.8, 43.9],
  ["MNG", 113.5, 45.9],
];
const labelPoints: Record<string, Coordinates> = {
  KOR: [127.95, 36.2],
  PRK: [127.2, 40.55],
  JPN: [138.2, 36.8],
  RUS: [90, 60],
  MYS: [102, 4],
  IDN: [112, -1],
  PHL: [121, 14.2],
  VNM: [105, 20.4],
  FRA: [2.5, 46.3],
  THA: [101, 16.2],
};

export function labels(
  ctx: CanvasRenderingContext2D,
  atlas: AtlasData,
  frame: Frame,
  project: Position,
  density: number,
  active?: Country,
  globeRadius?: number,
  lateral = false,
  satellite = false,
  boxes: LabelArea[] = [],
) {
  const used = new Set<string>();
  const compact = frame.width <= 740;

  function place(
    point: Coordinates,
    text: string,
    size: number,
    tracking: number,
    country?: Country,
    shift = 0,
  ) {
    const p = project(point);
    if (!p) return;
    const x = p[0] + shift,
      y = p[1];
    const w = (size * 0.9 + tracking) * text.length + 10 + Math.abs(shift) * 0.35;
    const h = size + 9;
    const side = frame.width - frame.availableWidth;
    if (side && x - w / 2 < side + 10) return;
    if (
      globeRadius &&
      Math.hypot(Math.abs(x - frame.x) + w / 2, Math.abs(y - frame.y) + h / 2) > globeRadius * 0.96
    )
      return;
    if (!compact && (x - w / 2 < 370 || x + w / 2 > frame.width - 86) && y - h / 2 < 76) return;
    if (
      x + w / 2 > frame.width - (compact ? 61 : 85) &&
      y + h / 2 > frame.height - (compact ? 215 : 265)
    )
      return;
    if (compact && y + h / 2 > frame.height - 40) return;
    if (compact && y - h / 2 < 59) return;
    if (x < w / 2 || y < h / 2 || x + w / 2 > frame.width || y + h / 2 > frame.height) return;
    if (boxes.some((b) => Math.abs(x - b.x) < (w + b.w) / 2 && Math.abs(y - b.y) < (h + b.h) / 2))
      return;
    const box = { x, y, w, h, country };
    boxes.push(box);
    return box;
  }

  ctx.save();
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  const font = '"Atlas Sans KR", "Apple SD Gothic Neo", sans-serif';
  function write(
    box: LabelArea,
    text: string,
    size: number,
    weight: number,
    color: string,
    spacing: number,
    outline: string,
    lineWidth: number,
  ) {
    ctx.font = weight + " " + size + "px " + (color === "#384c47" ? '"Atlas Serif", ' : "") + font;
    ctx.letterSpacing = spacing + "px";
    ctx.strokeStyle = satellite ? "rgba(15,34,49,.82)" : outline;
    ctx.lineWidth = lineWidth;
    ctx.fillStyle = satellite ? (color === "#407d98" ? "#c9eaff" : "white") : color;
    const x = box.x + spacing / 2;
    if (lineWidth) ctx.strokeText(text, x, box.y);
    ctx.fillText(text, x, box.y);
  }
  function countryLabel(country: Country, loc: Coordinates) {
    if (used.has(country.code)) return;
    const large = country.areaKm2 >= 650000;
    const text = country.name;
    const size = (density > 20 ? (large ? 21 : 17) : 13) - (compact ? 1 : 0);
    const spacing = text.length > 4 ? 0.3 : density > 20 ? 4 : 1;
    const box = place(loc, text, size, spacing, country);
    if (!box) return;
    used.add(country.code);
    write(box, text, size, 680, "#384c47", spacing, "rgba(249,252,242,.82)", 3);
  }

  if (active) {
    const p = project(active.center);
    if (p && lateral) {
      const width = Math.min(frame.width * 0.17, 84) + active.name.length * 16 + 62;
      boxes.push({
        x: p[0] + width / 2 - 10,
        y: p[1],
        w: width,
        h: compact ? 30 : 42,
        country: active,
      });
    } else if (p)
      boxes.push({
        x: p[0],
        y: p[1] - 18,
        w: Math.max(105, active.name.length * 16 + 49),
        h: 69,
        country: active,
      });
    used.add(active.code);
  }
  for (const c of atlas.countriesByArea) {
    if (Math.sqrt(c.areaKm2) * density * rad < (density < 10 ? 41 : 14)) continue;
    countryLabel(c, labelPoints[c.code] ?? c.center);
    if (density > 9 && c.period?.points && !used.has(c.code)) {
      // Prefer the interior point closest to the center of the visible region.
      let best: Coordinates | undefined,
        distance = Infinity;
      for (const point of c.period.points) {
        const hit = project(point);
        if (!hit) continue;
        const d = ((hit[0] - frame.x) / frame.width) ** 2 + ((hit[1] - frame.y) / frame.height) ** 2;
        if (d < distance) {
          distance = d;
          best = point;
        }
      }
      if (best) countryLabel(c, best);
    }
  }
  if (density > 16 && !atlas.year)
    for (const [code, lon, lat] of regional) {
      const c = atlas.catalog.byCode.get(code);
      if (c) countryLabel(c, [lon, lat]);
    }
  if (atlas.rivers && density >= 15) {
    for (const [text, lon, lat] of [
      ["유프라테스강", 41, 33.8],
      ["티그리스강", 44.3, 35.7],
      ["나일강", 31.55, 27.6],
      ["인더스강", 69.4, 27.92],
      ["황허", 113, 35.1],
    ] as const) {
      const box = place([lon, lat], text, 13, 1);
      if (box) write(box, text, 13, 630, "#245977", 1, "#fffef4cf", 3);
    }
  }
  for (const [text, lon, lat, min] of seas) {
    if (
      (atlas.year && !text.includes("태평양") && !text.includes("대서양") && text !== "인도양") ||
      density < min ||
      (text === "태평양" && density > 17) ||
      (globeRadius && density < 10 && text.includes("태평양") && lon < 0)
    )
      continue;
    const size = text.includes("태평양") && density >= 18 ? 16 : 13;
    const spacing = density >= 17 ? 5 : 3;
    const box = place([lon, lat], text, size, spacing);
    if (box) write(box, text, size, 530, "#407d98", spacing, "rgba(218,242,252,.4)", 2.5);
  }
  if (density >= 9)
    for (const city of atlas.cities) {
      if (city.rank > (city.capital ? Math.log2(density) - 0.25 : Math.log2(density) - 1.25)) continue;
      const text = city.name;
      const size = (city.capital ? 14 : 12.5) - (compact ? 1 : 0);
      const offset = size * text.length * 0.43 + 8;
      const box = place(city.point, text, size, 0, undefined, offset);
      if (!box) continue;
      const x = box.x - offset;
      ctx.beginPath();
      ctx.arc(x, box.y, city.capital ? 4.1 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = city.capital ? "#fff" : "#596961";
      ctx.fill();
      ctx.lineWidth = city.capital ? 1.7 : 1.25;
      ctx.strokeStyle = city.capital ? "#52615a" : "white";
      ctx.stroke();
      if (city.capital) {
        ctx.beginPath();
        ctx.arc(x, box.y, 1.75, 0, Math.PI * 2);
        ctx.fillStyle = "#52615a";
        ctx.fill();
      }
      write(
        box,
        text,
        size,
        city.capital ? 620 : 510,
        city.capital ? "#344b4a" : "#50615e",
        0,
        "rgba(255,255,255,.85)",
        2.7,
      );
    }
  ctx.restore();
  return boxes.filter((b) => b.country);
}
