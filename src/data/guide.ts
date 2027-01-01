import type { HistoricalRow, SearchIndex } from "./dictionary.ts";
export type Version = [code: string, year: number | null, name: string];
export type Change = [year: number, from: string, to: string, kind: string, description: string];
export type Guide = {
  states: Record<string, Version[]>;
  events: Change[];
  highlights?: Record<string, [string, number, string][]>;
  local?: Record<string, [string, number, string][]>;
};
export interface Reference {
  code: string;
  name: string;
  year: number;
  english: string;
  score: number;
  war?: boolean;
  moment?: boolean;
}

export function buildGuide(data: Guide) {
  const byCode = new Map<string, string>();
  for (const [id, rows] of Object.entries(data.states)) {
    for (const [code] of rows) byCode.set(code, id);
  }
  return function links(code?: string, name?: string, locator?: string) {
    const id = code && byCode.get(code);
    const place = locator ?? code;
    const highlights = (place && data.local?.[place]) || (name && data.highlights?.[name]) || [];
    if (!id && !highlights.length) return;
    const versions = id ? data.states[id] : [];
    const events = data.events.flatMap(([when, from, to, kind, text]) => {
      if (id !== from && id !== to) return [];
      const before = id === to,
        other = before ? from : to;
      const choices = data.states[other];
      // Show the closest available map on the appropriate side of the event.
      const target = before
        ? (choices.findLast((v) => v[1] !== null && v[1] <= when) ?? choices[0])
        : (choices.find((v) => v[1] === null || v[1] >= when) ?? choices.at(-1)!);
      return [{ before, when, kind, text, target }];
    });
    return { versions, events, highlights };
  };
}
let guide: Promise<ReturnType<typeof buildGuide>> | undefined;
let find: Promise<SearchIndex> | undefined;
async function read<T>(file: string): Promise<T> {
  const response = await fetch(import.meta.env.BASE_URL + "history/" + file + ".json");
  if (!response.ok) throw new Error(file);
  return response.json();
}
export function getGuide() {
  return (guide ??= read<Guide>("guide")
    .then(buildGuide)
    .catch((e) => {
      guide = undefined;
      throw e;
    }));
}
export function getReferences() {
  return (find ??= Promise.all([
    read<HistoricalRow[]>("find"),
    import("./dictionary.ts"),
    read<HistoricalRow[]>("frontier-names"),
  ])
    .then(([items, { historicalSearch }, extra]) => historicalSearch([...items, ...extra]))
    .catch((e) => {
      find = undefined;
      throw e;
    }));
}

export type PlaceIndex = Record<string, [number, string, string][]>;
let places: Promise<PlaceIndex> | undefined;
export function getPlaces() {
  return (places ??= read<PlaceIndex>("places").catch((error) => {
    places = undefined;
    throw error;
  }));
}
