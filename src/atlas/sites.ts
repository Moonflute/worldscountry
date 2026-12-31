import type { Frame } from "./camera.ts";
import type { Coordinates } from "../data/catalog.ts";
import type { LabelArea } from "./labels.ts";

export interface Pin {
  node: HTMLButtonElement;
  point: Coordinates;
  width: number;
}

type Group = LabelArea & { pin: Pin; count: number };
type Side = "right" | "left" | "above" | "below";
const sides: Side[] = ["right", "left", "above", "below"];

function collision(box: LabelArea, other: LabelArea) {
  return (
    Math.abs(box.x - other.x) < (box.w + other.w) / 2 &&
    Math.abs(box.y - other.y) < (box.h + other.h) / 2
  );
}

// No layout reads during motion. First reserve the projected *points*, then
// try four placements for each label. A later pin cannot obscure earlier text.
export function positionSites(
  pins: Pin[],
  project: (point: Coordinates) => Coordinates | null,
  f: Frame,
  boxes: LabelArea[],
  country: Coordinates | null,
  lateral: boolean,
) {
  const groups: Group[] = [];
  const marker = country && {
    x: country[0] + (lateral ? 65 : 0),
    y: country[1] - (lateral ? 0 : 39),
    w: lateral ? 150 : 164,
    h: 45,
  };
  for (const pin of pins) {
    const { node, point } = pin;
    const p = project(point);
    const visible = p && p[0] >= 10 && p[0] <= f.width - 10 && p[1] >= 10 && p[1] <= f.height - 10;
    const group = visible && groups.find((b) => (b.x - p[0]) ** 2 + (b.y - p[1]) ** 2 < 26 ** 2);
    const hidden = !visible || !!group;
    if (node.hidden !== hidden) node.hidden = hidden;
    if (group) group.count++;
    if (hidden || !p) continue;
    const [x, y] = p;
    node.style.transform = "translate3d(" + x + "px," + y + "px,0) translate(-50%, -50%)";
    const box = { x, y, w: 30, h: 30, pin, count: 1 };
    groups.push(box);
    boxes.push(box);
  }
  for (const group of groups) {
    const {
      x,
      y,
      pin: { node, width },
      count,
    } = group;
    const label = node.getAttribute("aria-label") ?? "";
    const title = count === 1 ? label : label + " 외 " + (count - 1) + "곳 · 확대해서 보기";
    if (node.title !== title) node.title = title;
    if (count > 1) {
      if (node.dataset.count !== String(count)) node.dataset.count = String(count);
    } else if (node.dataset.count) delete node.dataset.count;

    let side: Side | "hidden" = "hidden";
    if (count === 1)
      for (const candidate of sides) {
        const dx = candidate === "right" ? 1 : candidate === "left" ? -1 : 0;
        const dy = candidate === "below" ? 1 : candidate === "above" ? -1 : 0;
        const box = { x: x + dx * (width / 2 + 14), y: y + dy * 27, w: width, h: 25 };
        if (
          box.x - width / 2 < 3 ||
          box.x + width / 2 > f.width - 3 ||
          box.y < 15 ||
          box.y > f.height - 15 ||
          (marker && collision(box, marker)) ||
          boxes.some((b) => b !== group && collision(box, b))
        )
          continue;
        side = candidate;
        boxes.push(box);
        break;
      }
    if (node.dataset.side !== side) node.dataset.side = side;
  }
}
