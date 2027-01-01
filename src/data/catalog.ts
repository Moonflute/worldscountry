export type Coordinates = [number, number]; // [longitude, latitude], in degrees

export interface Statistic {
  value: number;
  year: number;
  unit: "people" | "USD" | "USD/person" | "%" | "years" | "births/woman";
  source: "World Bank" | "UNSD" | "IMF" | "Natural Earth" | "GDP / population";
  indicator?: string;
}

export interface Period {
  mapYear?: number;
  /** 0 base map, 1 dated territory, 2 base clipped to the dated layer. */
  source?: 0 | 1 | 2;
  supplemental?: boolean;
  unmapped?: boolean;
  /** A small modern land outline added solely to locate the historical entry. */
  locator?: string;
  guide?: string;
  change?: import("./chronicle.ts").LocalChange;
  year: number;
  subject: string | null;
  links: string[];
  related?: string[];
  span: number;
  points?: Coordinates[];
}

export interface CountryRecord {
  period?: Period;
  profile?: string;
  code: string;
  iso2: string;
  english: string;
  aliases: string[];
  capitals: { ko: string; en: string }[];
  region: string;
  subregion: string;
  areaKm2: number;
  population: Statistic | null;
  numericCode: string | null;
  nativeNames: string[];
  officialName: string;
  flag: { svg: string; emoji: string };
  wikidataId: string | null;
  callingCodes: string[];
  domains: string[];
  timeZones: string[];
  government: {
    type: string;
    legislature: string | null;
    source: string;
    asOf: string;
  };
  geography: { coastlineKm: number | null; meanElevationM: number | null };
  economy: {
    gdp: Statistic | null;
    gdpPerCapita: Statistic | null;
    growth: Statistic | null;
    inflation: Statistic | null;
  };
  society: {
    lifeExpectancy: Statistic | null;
    fertility: Statistic | null;
    urbanPopulation: Statistic | null;
    internetUsers: Statistic | null;
  };
  languages: string[];
  currencies: string[];
  unMember: boolean;
  landlocked: boolean;
  borders: string[];
  center: Coordinates;
}

export type Country = CountryRecord & { name: string };
export type CountryDatabase = Record<string, CountryRecord>;

export function normalize(text: string) {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s.,·'’()_-]/g, "")
    .replace(/[\u00c0-\u024f]/g, (ch) => ch.normalize("NFD").replace(/\p{M}/gu, ""));
}

// Country names are the editing/lookup keys. Joins and saved references use codes.
export function createCatalog(records: CountryDatabase) {
  const countries: Country[] = Object.entries(records).map(([name, entry]) => ({ ...entry, name }));
  const byCode = new Map(countries.map((c) => [c.code, c]));
  const index = countries.map((country) => ({
    country,
    names: [
      country.name,
      country.english,
      country.code,
      country.iso2,
      ...country.aliases,
      country.officialName,
      ...country.nativeNames,
    ].map(normalize),
    capitals: country.capitals.flatMap((c) => [normalize(c.ko), normalize(c.en)]),
  }));

  function search(query: string) {
    const term = normalize(query);
    if (!term) return countries;
    // Exact country matches precede aliases, then capitals, then partial matches.
    const results = [];
    for (const { country, names, capitals } of index) {
      const exact = names.indexOf(term);
      let score = Infinity;
      if (exact >= 0) score = Math.min(4, exact);
      else if (capitals.includes(term)) score = 5;
      else if (names.slice(0, 4).some((name) => name.startsWith(term))) score = 6;
      else if (names.some((name) => name.startsWith(term))) score = 7;
      else if (capitals.some((name) => name.startsWith(term))) score = 8;
      else if (names.some((name) => name.includes(term))) score = 9;
      else if (capitals.some((name) => name.includes(term))) score = 10;
      if (Number.isFinite(score)) results.push({ country, score });
    }
    return results.sort((a, b) => a.score - b.score).map((result) => result.country);
  }

  function byName(name: string) {
    const term = normalize(name);
    if (!term) return undefined;
    const match =
      index.find((item) => item.names[0] === term) ?? index.find((item) => item.names.includes(term));
    return match?.country;
  }

  function neighbors(country: Country) {
    return country.borders
      .flatMap((code) => byCode.get(code) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  }

  // Quiz callers choose a cohort and one reporting year. Nulls never become zero.
  function ranking(
    statistic: (c: Country) => Statistic | null,
    year: number,
    include: (c: Country) => boolean,
  ) {
    return countries
      .filter(include)
      .flatMap((country) => {
        const stat = statistic(country);
        return stat?.year === year ? [{ country, stat }] : [];
      })
      .sort((a, b) => b.stat.value - a.stat.value);
  }

  return { countries, byCode, byName, search, neighbors, ranking };
}

export type Catalog = ReturnType<typeof createCatalog>;
