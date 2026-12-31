import articles from "../../scripts/history/articles.json" with { type: "json" };

type Article = [dates: string, capital: string, body: string];
type ArticleData = [
  name: string,
  from: number | null,
  to: number | null,
  ...Article,
  sources: string[],
];

export const readings = (articles as ArticleData[]).map(
  ([name, from, to, dates, capital, text, sources]) => ({
    key: from === null ? name : name + "@" + from + (to === from ? "" : ".." + to),
    name,
    from,
    to,
    note: [dates, capital, text] as Article,
    sources,
  }),
);

// Match the civil year, never the reconstruction's date. For example, a
// map shared with 1400 must not shift the Joseon court out of Gaegyeong in 1392.
type Reading = (typeof readings)[number];
const entries = new Map<string, Reading[]>();
for (const item of readings) {
  if (!entries.has(item.name)) entries.set(item.name, []);
  entries.get(item.name)!.push(item);
}

export function entryFor(year: number, name: string) {
  const candidates = entries.get(name);
  return (
    candidates?.find((a) => a.from !== null && a.to !== null && a.from <= year && year <= a.to) ??
    candidates?.find((a) => a.from === null)
  );
}
export function articleFor(year: number, name: string): Article | undefined {
  return entryFor(year, name)?.note;
}
