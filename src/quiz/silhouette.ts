import { geoArea, geoAzimuthalEqualArea, geoPath, geoDistance, geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import type { Country } from "../data/catalog.ts";
import type { Borders } from "../data/load.ts";

// Use the offline shapes, with north up and the date line away from the
// country. Tiny outlying islets should not shrink the main outline to a dot.
export function silhouette(borders: Borders, country: Country) {
  const record = borders.objects.countries.geometries.find((g) => g.id === country.code);
  if (!record || (record.type !== "Polygon" && record.type !== "MultiPolygon"))
    throw new Error(country.code);
  const decoded = feature(borders, record);
  if (!("geometry" in decoded)) throw new Error(country.code);
  const shape = decoded.geometry;
  const footprint = geoArea(shape);
  if (shape.type === "MultiPolygon") {
    const main = shape.coordinates.filter((coordinates) => {
      const part = { type: "Polygon" as const, coordinates };
      const share = geoArea(part) / footprint;
      return (
        share >= 0.1 ||
        (share >= 0.001 && geoDistance(country.center, geoCentroid(part)) <= 2.5 * Math.sqrt(footprint))
      );
    });
    if (main.length) shape.coordinates = main;
  }
  const [lon, lat] = country.center;
  const projection = geoAzimuthalEqualArea()
    .rotate([-lon, -lat])
    .precision(0.25)
    .fitExtent(
      [
        [9, 9],
        [303, 167],
      ],
      shape,
    );
  return geoPath(projection).digits(2)(shape) ?? "";
}
