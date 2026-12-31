import rawChanges from "../../scripts/history/changes.json" with { type: "json" };
import rawWars from "../../scripts/history/wars.json" with { type: "json" };
import type { War } from "./war.ts";

// A local chronology can change the label, administration and reading for one
// historical footprint. Its original polygon and stable ID remain traceable.
export interface LocalChange {
  from: number;
  to: number;
  base: string;
  name: string;
  english: string;
  text: string;
  sources: string[];
  subject?: string | null;
  guide?: string;
}
export const changes = rawChanges as unknown as LocalChange[];
export function changesFor(year: number) {
  return new Map(
    changes.filter((rule) => rule.from <= year && year <= rule.to).map((rule) => [rule.base, rule]),
  );
}

export const wars = rawWars as unknown as War[];
export const activeWars = (year: number) => wars.filter(({ from, to }) => from <= year && year <= to);
export * from "./war.ts";
