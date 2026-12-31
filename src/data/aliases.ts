import raw from "../../scripts/history/aliases.json" with { type: "json" };

// Historical search terms include variant names, associated people and centres.
// They are lookup terms, not additional political entities or succession claims.
const aliases: Record<string, string[]> = raw;
export const keywordsFor = (name: string) => (Object.hasOwn(aliases, name) ? aliases[name] : []);
