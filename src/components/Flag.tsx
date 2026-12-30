import type { Country } from "../data/catalog";

export function Flag({ country }: { country: Country }) {
  return (
    <img
      className="flag"
      src={import.meta.env.BASE_URL + country.flag.svg}
      alt={country.name + " 국기"}
      loading="lazy"
    />
  );
}
