import type { Continent } from "./game.ts";
import type { RegionView } from "../atlas/camera.ts";

// Frame the same region for every question, independent of its answer.
export const regionViews: Record<Continent, RegionView | undefined> = {
  "전 세계": undefined,
  아시아: { lon: 91, lat: 28, width: 128, height: 82 },
  유럽: { lon: 16, lat: 54, width: 83, height: 48 },
  아프리카: { lon: 17, lat: 2, width: 78, height: 79 },
  북아메리카: { lon: -98, lat: 39, width: 103, height: 75 },
  남아메리카: { lon: -60, lat: -21, width: 58, height: 74 },
  오세아니아: { lon: 153, lat: -17, width: 89, height: 62 },
};
