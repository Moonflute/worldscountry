import type { Difficulty } from "../data/difficulty.ts";
import type { Country } from "../data/catalog.ts";
import { money, number } from "../data/format.ts";

export const metrics = ["population", "gdp", "area"] as const;
export type Metric = (typeof metrics)[number];
export const metricNames = { population: "인구", gdp: "명목 GDP", area: "면적" };
export const referenceYear = 2024;
export const tolerances = { 하: 30, 중: 20, 상: 10 } as const satisfies Record<Difficulty, number>;

export function metricValue(c: Country, metric: Metric) {
  if (metric === "area") return c.areaKm2;
  const stat = metric === "population" ? c.population : c.economy.gdp;
  return stat?.year === referenceYear ? stat.value : NaN;
}

export const rawUnits = { population: "명", gdp: " 달러", area: " km²" };
export function raw(metric: Metric, value: number) {
  return number(value) + rawUnits[metric];
}
export function valueLabel(metric: Metric, country: Country) {
  const n = metricValue(country, metric);
  // Keep close GDP pairs (e.g. Niger and Nicaragua) visibly distinct.
  if (metric === "gdp") return n >= 1e8 && n < 1e12 ? number(n / 1e8) + "억 달러" : money(n);
  return raw(metric, n);
}

// Each selectable multiplier is a power of ten, also used for decimal input.
export const units = {
  population: [
    ["만 명", 4],
    ["명", 0],
    ["억 명", 8],
  ],
  gdp: [
    ["억 달러", 8],
    ["조 달러", 12],
    ["만 달러", 4],
    ["달러", 0],
  ],
  area: [
    ["km²", 0],
    ["만 km²", 4],
  ],
} as const;

export function validEstimate(value: number, metric: Metric) {
  return (
    value > 0 &&
    value <= Number.MAX_SAFE_INTEGER &&
    (metric !== "population" || Number.isInteger(value))
  );
}

export function parseEstimate(text: string, metric: Metric, power: number): number | null {
  const raw = text.normalize("NFKC").trim();
  if (!units[metric].some(([, p]) => p === power)) return null;
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(raw)) return null;
  const value = Number(raw.replaceAll(",", "") + "e" + power);
  return validEstimate(value, metric) ? value : null;
}

export function withinTolerance(guess: number, actual: number, difficulty: Difficulty) {
  const tolerance = tolerances[difficulty];
  // Allow the last bit of floating point rounding on the two endpoints.
  return (
    actual > 0 &&
    Number.isFinite(actual) &&
    Math.abs(guess - actual) <= actual * (tolerance / 100 + Number.EPSILON)
  );
}

// Return the widest interval whose displayed endpoints are accepted. Whole
// people and two-decimal GDP or area labels need different rounding steps.
export function answerRange(actual: number, metric: Metric, difficulty: Difficulty) {
  const tolerance = tolerances[difficulty];
  const divisor = metric === "gdp" ? (actual >= 1e8 ? 1e8 : 1e4) : 1;
  const unit = metric === "gdp" ? (divisor === 1e8 ? "억 달러" : "만 달러") : rawUnits[metric];
  const step = divisor / (metric === "population" ? 1 : 100);
  const low = Math.ceil((actual * (100 - tolerance)) / (100 * step)) * step;
  const high = Math.floor((actual * (100 + tolerance)) / (100 * step)) * step;
  return { divisor, unit, low, high };
}

export function percentDifference(value: number, reference: number) {
  return (Math.abs(value - reference) / reference) * 100;
}

export function percentText(error: number) {
  if (error === 0) return "0%";
  if (error < 0.1) return "0.1% 미만";
  if (error >= 99.95 && error < 100) return "99.9% 초과";
  return error.toLocaleString("ko-KR", { maximumFractionDigits: 1 }) + "%";
}

export function errorText(guess: number, actual: number, difficulty: Difficulty) {
  const error = percentDifference(guess, actual);
  const tolerance = tolerances[difficulty];
  if (!withinTolerance(guess, actual, difficulty) && error < tolerance + 0.05)
    return tolerance + "% 초과";
  return percentText(error);
}
