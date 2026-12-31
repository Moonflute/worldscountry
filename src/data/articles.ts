import articles from "../../scripts/history/articles.json" with { type: "json" };
type Article = [dates: string, capital: string, body: string];
const notes: Record<string, string[]> = articles;
export function articleFor(year: number, name: string): Article | undefined {
  const row = notes[year + name] ?? notes[name];
  return row?.length === 3 ? [row[0], row[1], row[2]] : undefined;
}
