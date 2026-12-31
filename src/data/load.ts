import type { GeometryCollection, Topology } from "topojson-specification";
import type { Coordinates, CountryDatabase } from "./catalog";
import { createCatalog } from "./catalog";

export interface City {
  name: string;
  point: Coordinates;
  capital: boolean;
  rank: number;
}

export type Borders = Topology<{ countries: GeometryCollection }>;
async function data<T>(file: string): Promise<T> {
  const response = await fetch(import.meta.env.BASE_URL + "data/" + file + ".json");
  if (!response.ok) throw new Error(file + " " + response.status);
  return response.json();
}

async function atlasFiles(): Promise<[CountryDatabase, City[], Borders, Borders]> {
  if (import.meta.env.PROD && typeof DecompressionStream === "function") {
    try {
      const response = await fetch(import.meta.env.BASE_URL + "data/atlas.pack");
      if (response.ok && response.body) {
        const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
        return await new Response(stream).json();
      }
    } catch {
      /* Static mirrors can always use the original JSON files. */
    }
  }
  return Promise.all([
    data<CountryDatabase>("countries"),
    data<City[]>("cities"),
    data<Borders>("boundaries"),
    data<Borders>("overview"),
  ]);
}

export async function loadAtlas() {
  const [records, cities, borders, overview] = await atlasFiles();
  const catalog = createCatalog(records);
  return {
    catalog,
    countriesByArea: [...catalog.countries].sort((a, b) => b.areaKm2 - a.areaKm2),
    cities,
    borders,
    overview,
  };
}
export type AtlasData = Awaited<ReturnType<typeof loadAtlas>> & {
  year?: number;
  mapYear?: number;
  byPlace?: Map<string, string[]>;
  contemporaries?: import("./catalog.ts").Country[];
  conflicts?: import("./chronicle.ts").War[];
  rivers?: import("geojson").Feature<import("geojson").MultiLineString>;
};
