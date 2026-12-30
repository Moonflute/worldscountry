import type { GeometryCollection, Topology } from "topojson-specification";
import { feature } from "topojson-client";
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

export async function loadAtlas() {
  const [records, cities, detail, overview] = await Promise.all([
    data<CountryDatabase>("countries"),
    data<City[]>("cities"),
    data<Borders>("boundaries"),
    data<Borders>("overview"),
  ]);
  const countries = feature(detail, detail.objects.countries).features;
  const catalog = createCatalog(records);
  return {
    catalog,
    countriesByArea: [...catalog.countries].sort((a, b) => b.areaKm2 - a.areaKm2),
    cities,
    borders: new Map(countries.map((shape) => [String(shape.id), shape])),
    overview: feature(overview, overview.objects.countries),
  };
}
export type AtlasData = Awaited<ReturnType<typeof loadAtlas>>;
