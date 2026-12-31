import type { Country } from "./catalog.ts";
import type { AtlasData } from "./load.ts";
import source from "../../scripts/history/eras.json" with { type: "json" };

export type Year = number;
export const eras = (source as [number, string, string, string][]).map(
  ([year, title, focus, summary]) => ({ year, title, focus, summary }),
);
export const years = eras.map((e) => e.year);
export const periods = Object.fromEntries(eras.map((e) => [e.year, e.title]));
export const yearKey = (year: number) => (year < 0 ? "bc" + -year : String(year));
export const dateLabel = (year: number) => (year < 0 ? "기원전 " + -year + "년" : year + "년");
export const yearDisplay = (year: number) => (year < 0 ? "BC " + -year : String(year));
export function yearOf(hash: string) {
  const id = hash.slice(1);
  return years.find(
    (y) =>
      id === yearKey(y) ||
      id === String(y) ||
      id === yearKey(y) + "-world" ||
      id.startsWith("H" + yearKey(y) + "-"),
  );
}
export function atLocation(atlas: AtlasData, anchor?: Country) {
  return anchor && atlas.catalog.countries.find((c) => c.period?.links.includes(anchor.code));
}
