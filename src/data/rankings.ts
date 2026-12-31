import type { Country } from "./catalog.ts";

export const metrics = ["population", "gdp", "area"] as const;
export type Metric = (typeof metrics)[number];
export const metricNames = { population: "인구", gdp: "명목 GDP", area: "면적" };
export const referenceYear = 2024;

export function metricYear(c: Country, metric: Metric) {
  if (metric === "area") return undefined;
  return (metric === "population" ? c.population : c.economy.gdp)?.year;
}

export function metricValue(c: Country, metric: Metric, year = referenceYear) {
  if (metric === "area") return c.areaKm2;
  const stat = metric === "population" ? c.population : c.economy.gdp;
  return stat?.year === year ? stat.value : NaN;
}

// Both the entry and quiz use competition ranks (1, 2, 2, 4). The quiz
// filters its targets geographically, never the comparison population.
export function worldRank(countries: readonly Country[], target: Country, metric: Metric) {
  const year = metricYear(target, metric);
  const value = metricValue(target, metric, year);
  if (!target.unMember || !Number.isFinite(value) || value <= 0) return;
  let rank = 1,
    count = 0;
  for (const c of countries) {
    if (!c.unMember) continue;
    const other = metricValue(c, metric, year);
    if (!Number.isFinite(other) || other <= 0) continue;
    count++;
    if (other > value) rank++;
  }
  return { rank, count };
}
