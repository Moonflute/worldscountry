import { normalize } from "./catalog.ts";
import { keywordsFor } from "./aliases.ts";
import { readerHash } from "./history.ts";
import { warResults } from "./war-search.ts";
import type { Reference } from "./guide.ts";
import type { War } from "./war.ts";
import rawWars from "../../scripts/history/wars.json" with { type: "json" };

export type Moment = [code: string, year: number, title: string, ...terms: string[]];
export type HistoricalRow = [
  code: string,
  year: number,
  name: string,
  english: string,
  moments?: Moment[],
];
export type SearchIndex = (query: string, year?: number, omit?: Set<string>) => Reference[];

// Loaded on demand by the search box. Keep the same normalization as the
// current atlas. The result links to a stable shape, year, or exact battlefield.
export function historicalSearch(rows: HistoricalRow[]): SearchIndex {
  const index = rows.map(([code, year, name, english, moments]) => ({
    code,
    year,
    name,
    english,
    terms: [name, english, ...keywordsFor(name)].map(normalize),
    moments: moments?.map(([code, year, title, ...aliases]) => ({
      code,
      year,
      title,
      keys: [title, ...aliases].map(normalize),
    })),
  }));
  return (query, current, omit) => {
    const term = normalize(query);
    if (!term) return [];
    const results: Reference[] = [];
    for (const { code, year, name, english, terms, moments } of index) {
      if (moments && term.length >= 2 && term !== terms[0]) {
        const exact = moments.find((m) => m.keys.includes(term));
        const point = exact ?? moments.find((m) => m.keys.some((k) => k.includes(term)));
        if (point && (exact || (!terms.includes(term) && !terms[0].includes(term)))) {
          if (point.year !== current || !omit?.has(name)) {
            results.push({
              name,
              code: point.code,
              year: point.year,
              english: point.title,
              score: exact ? 1 : 4,
              moment: true,
            });
          }
          continue;
        }
      }
      if (omit?.has(name)) continue;
      const score =
        terms[0] === term
          ? 0
          : terms.includes(term)
            ? 1
            : terms[0].startsWith(term) || terms[1].startsWith(term)
              ? 2
              : terms[0].includes(term) || terms[1].includes(term)
                ? 3
                : term.length > 1 && terms.some((t) => t.includes(term))
                  ? 4
                  : 5;
      if (score < 5) results.push({ code, year, name, english, score });
    }
    if ((term.length > 1 && !/^(기원전|서기|bc)?[0-9]+년?$/i.test(term)) || term === "625") {
      for (const { war, year: at, site, score } of warResults(
        rawWars as War[],
        query,
        current,
        false,
      )) {
        results.push({
          name: site ?? war.title,
          code: readerHash(at, undefined, war.id, site).slice(1),
          year: at,
          english: site ? war.title : "주요 교전 세력과 전장 보기",
          score: score + 1,
          war: true,
        });
      }
    }
    return results.sort((a, b) => a.score - b.score).slice(0, 12);
  };
}
