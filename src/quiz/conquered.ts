import type { Catalog } from "../data/catalog.ts";

export const conquestKey = "world-atlas:conquered:v1";

// This set is the entire saved game. No dates, answers or scores.
export function readConquest(catalog: Catalog): Set<string> {
  try {
    const codes: unknown = JSON.parse(localStorage.getItem(conquestKey) ?? "[]");
    if (Array.isArray(codes))
      return new Set(
        codes.filter((code) => typeof code === "string" && catalog.byCode.get(code)?.unMember),
      );
  } catch {
    /* A private tab may have no storage. */
  }
  return new Set();
}
