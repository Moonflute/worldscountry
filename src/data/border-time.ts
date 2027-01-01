import { feature } from "topojson-client";
import { geoContains } from "d3-geo";
import type { Coordinates, Country } from "./catalog.ts";
import type { AtlasData, Borders } from "./load.ts";
import samples from "../../scripts/history/comparisons.json" with { type: "json" };
import { borderYears, dateLabel, interval, lastYear, stepYear, occupationYear } from "./history.ts";

export { borderYears };
export function coverage(year: number) {
  const i = borderYears.findLastIndex((y) => y <= year);
  if (year === lastYear) return "현재";
  const first = borderYears[i];
  const last = i + 1 < borderYears.length ? stepYear(borderYears[i + 1], -1) : lastYear - 1;
  return first === last ? dateLabel(first) : interval(first, last);
}

export const comparisons = (
  samples as [number, string, string, string, number, number, number, number, string, number, number][]
).map(([year, id, area, title, lon, lat, width, height, place, x, y]) => ({
  year,
  before: stepYear(year, -1),
  id,
  area,
  title,
  region: { lon, lat, width, height },
  place,
  point: [x, y] as Coordinates,
}));
export type Comparison = (typeof comparisons)[number];
export function comparisonAt(year: number, id?: string) {
  if (!id) return;
  return comparisons.find((c) => c.id === id && (year === c.year || year === c.before));
}

export type ComparisonView = Comparison & { owner: Country; earlier: boolean };

// Resolve only when an event is opened. Use the actual displayed outlines
// after simplification, not a separate hand-maintained list of affiliations.
export function atPoint(borders: Borders, point: Coordinates) {
  const [x, y] = point;
  const geometry = borders.objects.countries.geometries.find((g) => {
    const b = g.bbox;
    if (b && (x < b[0] || x > b[2] || y < b[1] || y > b[3])) return false;
    return geoContains(feature(borders, g), point);
  });
  return geometry?.id as string | undefined;
}
export function compareView(atlas: AtlasData, id: string): ComparisonView | undefined {
  if (!atlas.year) return;
  const event = comparisonAt(atlas.year, id);
  if (!event) return;
  const owner = atlas.catalog.byCode.get(atPoint(atlas.borders, event.point) ?? "");
  if (!owner) return;
  return { ...event, owner, earlier: atlas.year === event.before };
}

export function mapCaution(year: number) {
  if (year >= 2014)
    return (
      "크림반도 등 우크라이나 내 점령·통제 구역을 구분한 개략도입니다. 영토 주권의 이전을 의미하지 않습니다." +
      (year >= 2022 ? " 2022년 말 구도를 사용하며 이후 전황은 반영하지 않습니다." : "")
    );
  if (year >= -57 && year < 100)
    return "초기 삼국의 건국 연대는 전승을 따릅니다. 진한·마한의 권역을 이용한 초기 신라·백제 표시는 그 전역을 다스렸다는 뜻이 아닙니다.";
  if (year === 1950)
    return "9월 초 낙동강 방어선 무렵을 단순화한 전시 통제 구역입니다. 연중 여러 차례 전선이 바뀌었습니다.";
  if (year === 1951 || year === 1952)
    return "정전 협상 중의 실제 전선을 복원하기 어려워 한반도는 전쟁 전 38선으로 표시했습니다.";
  if (year >= 1592 && year <= 1598)
    return "왜란 중의 일본군 진출 범위를 개략적으로 나타냅니다. 군대의 이동과 행정 지배 범위는 서로 다릅니다.";
  if (occupationYear(year))
    return "해당 연도의 대표적인 점령·통제 구역을 포함합니다. 실제 전선은 시기에 따라 달랐으며 주권의 이전을 뜻하지 않습니다.";
}
