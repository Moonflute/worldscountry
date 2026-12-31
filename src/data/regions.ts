import paths from "../../scripts/history/regions.json" with { type: "json" };

// Ordered reading choices for a modern region in a given reference layer.
// They supplement the one-point geographical index. Neither implies succession.
export function regionalPaths(layerYear: number, entries: Record<string, { name: string }>) {
  const names = new Map(Object.entries(entries).map(([id, c]) => [c.name, id]));
  const byPlace = new Map<string, string[]>();
  for (const [iso, start, end, ...labels] of paths as [string, number, number, ...string[]][]) {
    if (layerYear < start || layerYear > end) continue;
    const ids = labels.flatMap((label) => names.get(label) ?? []);
    if (ids.length) byPlace.set(iso, ids);
  }
  return byPlace;
}
