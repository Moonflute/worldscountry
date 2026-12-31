import type { Country } from "./catalog.ts";
import type { AtlasData } from "./load.ts";
import source from "../../scripts/history/eras.json" with { type: "json" };
import ranges from "../../scripts/history/ranges.json" with { type: "json" };

export type Year = number;
export const firstYear = ranges[0][0];
export const lastYear = new Date(Date.now() + 9 * 3600000).getUTCFullYear();
export const eras = (source as [number, string, string, string][]).map(
  ([year, title, focus, summary], index) => ({
    year,
    title,
    focus,
    summary,
    sourceYear: ranges[index][2] ?? year,
    from: ranges[index][0],
    to: ranges[index + 1] ? ranges[index + 1][0] - 1 : lastYear,
  }),
);
export const years = eras.map((e) => e.year);
export const periods = Object.fromEntries(eras.map((e) => [e.year, e.title]));
export const yearKey = (year: number) => (year < 0 ? "bc" + -year : String(year));
export const dateLabel = (year: number) => (year < 0 ? "기원전 " + -year + "년" : year + "년");
export const yearDisplay = (year: number) => (year < 0 ? "BC " + -year : String(year));
export function interval(from: number, to: number) {
  if (from === to) return dateLabel(from);
  return (
    (from < 0 ? "기원전 " : "") +
    Math.abs(from) +
    "–" +
    (from < 0 && to > 0 ? "서기 " : "") +
    Math.abs(to) +
    "년"
  );
}
export function validYear(year: number) {
  return Number.isInteger(year) && year !== 0 && year >= firstYear && year <= lastYear;
}
// A continuous slider index skips the non-existent year zero in civil dating.
export const ordinal = (year: number) => (year < 0 ? year : year - 1);
export const civilYear = (index: number) => (index < 0 ? index : index + 1);
export function stepYear(year: number, by: number) {
  return civilYear(Math.min(ordinal(lastYear), Math.max(firstYear, ordinal(year) + by)));
}
export function referenceFor(year: Year) {
  if (!validYear(year)) throw new RangeError("Out of range");
  return eras.findLast((era) => era.from <= year)!;
}
export function yearOf(hash: string) {
  const match = /^#(H)?(bc|-)?([1-9]\d{0,3})(.*)$/.exec(hash);
  if (!match) return;
  const [, legacy, bce, n, extra] = match;
  const year = Number(n) * (bce ? -1 : 1);
  if (!validYear(year)) return;
  if (legacy) return years.includes(year) && /^-\d{3,4}$/.test(extra) ? year : undefined;
  if (/^(?:-world|-war-[a-z0-9-]+(?:\/[^/?#]{1,500})?)?$/.test(extra)) return year;
  const country = /^\/H((?:bc)?[1-9]\d{0,3})-\d{3,4}$/.exec(extra);
  if (country?.[1] === yearKey(referenceFor(year).year)) return year;
}
export const countryId = (hash?: string) => hash?.match(/[#/](H(?:bc)?\d+-\d+)$/)?.[1];
export const conflictId = (hash?: string) => hash?.match(/-war-([a-z0-9-]+)(?:\/|$)/)?.[1];
export function siteLabel(hash?: string) {
  if (!conflictId(hash)) return;
  const label = hash?.split("/")[1];
  try {
    return label ? decodeURIComponent(label) : undefined;
  } catch {
    return;
  }
}
export function readerHash(year?: Year, country?: Country, war?: string, site?: string) {
  if (!year) return "#" + (country?.code ?? "world");
  if (war) return "#" + yearKey(year) + "-war-" + war + (site ? "/" + encodeURIComponent(site) : "");
  if (!country) return "#" + yearKey(year) + "-world";
  return (
    "#" + (country.code.startsWith("H" + yearKey(year) + "-") ? "" : yearKey(year) + "/") + country.code
  );
}
export function atLocation(atlas: AtlasData, anchor?: Country, preferred?: Country) {
  if (!anchor) return;
  const path = atlas.byPlace?.get(anchor.code);
  if (path) {
    const options = path.map((id) => atlas.catalog.byCode.get(id)!);
    return options.find((c) => c.code === preferred?.code || c.name === preferred?.name) ?? options[0];
  }
  return atlas.catalog.countries.find((c) => c.period?.links.includes(anchor.code));
}
