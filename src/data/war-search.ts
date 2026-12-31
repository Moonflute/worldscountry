import warTerms from "../../scripts/history/war-terms.json" with { type: "json" };
import { normalize } from "./catalog.ts";
import type { War } from "./war.ts";

const terms: Record<string, string[]> = warTerms;

function siteMatches(label: string, term: string) {
  const target = normalize(label);
  if (target.includes(term)) return true;
  // Common Korean names for battles use the name of the place plus its type.
  const place = term.replace(/(상륙작전|공방전|전투|대첩|해전|전역|전장|공성전|전투지)$/, "");
  return place.length >= 2 && target.includes(place);
}

export type WarResult = { war: War; year: number; site?: string; score: number };
export function warResults(
  wars: War[],
  query: string,
  current?: number,
  includeSides = true,
): WarResult[] {
  const numeric = /^(기원전|bc|-|서기)?([1-9]\d{0,3})년?$/.exec(
    query.toLowerCase().replaceAll(" ", ""),
  );
  const at =
    numeric && query.trim() !== "625"
      ? Number(numeric[2]) * (numeric[1] && numeric[1] !== "서기" ? -1 : 1)
      : undefined;
  const term = normalize(query);
  const hits: WarResult[] = [];
  for (const war of wars) {
    const year = current && war.from <= current && current <= war.to ? current : war.from;
    if (at !== undefined) {
      if (war.from <= at && at <= war.to) hits.push({ war, year: at, score: 0 });
      continue;
    }
    // A campaign can have a separate historical or translated name. Resolve an
    // exact place alias before the parent war so a search opens the right year.
    const exact = term && war.sites.find((site) => site[5]?.some((name) => normalize(name) === term));
    if (exact) {
      const [from, to, , , label] = exact;
      hits.push({ war, year: year >= from && year <= to ? year : from, site: label, score: 0 });
      continue;
    }
    const titles = [war.title, ...(terms[war.id] ?? [])].map(normalize);
    if (!term || titles.some((t) => t.includes(term))) {
      const restart = war.id === "imjin" && term.startsWith("정유");
      hits.push({
        war,
        year: restart ? Math.max(1597, year) : year,
        score: titles.includes(term) ? 0 : 1,
      });
      continue;
    }
    const sites = war.sites.filter(
      (s) =>
        siteMatches(s[4], term) ||
        (term.length > 1 && s[5]?.some((alias) => normalize(alias).includes(term))),
    );
    const site = sites.find(([from, to]) => year >= from && year <= to) ?? sites[0];
    if (site) {
      const [from, to, , , label] = site;
      hits.push({
        war,
        year: year >= from && year <= to ? year : from,
        site: label,
        score: normalize(label) === term ? 1 : 2,
      });
      continue;
    }
    if (includeSides) {
      const participant = [...war.a, ...war.b].find(([name]) => normalize(name).includes(term));
      if (participant) {
        const [, joined = war.from, left = war.to] = participant;
        hits.push({ war, year: year >= joined && year <= left ? year : joined, score: 3 });
      }
    }
  }
  return hits.sort((a, b) => a.score - b.score);
}
