import { borderIndex } from "./border-db.ts";
import { readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { neighbors } from "topojson-client";
import type { CountryDatabase } from "../src/data/catalog.ts";
import type { Guide } from "../src/data/guide.ts";
import type { HistoryLayer } from "../src/data/load-era.ts";
import { eras, yearKey } from "../src/data/history.ts";
import { chronicle } from "./chronicle.ts";
import { regionalPaths } from "../src/data/regions.ts";
import { changesFor } from "../src/data/chronicle.ts";
import { articleFor } from "../src/data/articles.ts";

function read<T>(file: string): T {
  return JSON.parse(readFileSync("public/" + file, "utf8"));
}

// Observations belong to their reporting area and year. A common map
// location must never imply a legal succession or a shared time series.
export function temporal(db: DatabaseSync, countries: CountryDatabase) {
  db.exec(`
 CREATE TABLE atlas_eras (
   era TEXT PRIMARY KEY, year INTEGER UNIQUE CHECK(year<>0),
   title TEXT NOT NULL, summary TEXT NOT NULL, map_file TEXT NOT NULL,
   CHECK((era='now')=(year IS NULL))
 ) STRICT;
 CREATE TABLE atlas_entities (
   entity TEXT PRIMARY KEY,
   current_code TEXT UNIQUE REFERENCES countries(code)
 ) STRICT;
 CREATE TABLE atlas_versions (
   id TEXT PRIMARY KEY, entity TEXT NOT NULL REFERENCES atlas_entities(entity),
   era TEXT NOT NULL REFERENCES atlas_eras(era), name TEXT NOT NULL, english TEXT NOT NULL,
   lon REAL NOT NULL, lat REAL NOT NULL, authority TEXT,
   period_label TEXT, center_name TEXT, profile TEXT,
   UNIQUE(entity,era), UNIQUE(era,name)
 ) STRICT;
 CREATE INDEX atlas_names ON atlas_versions(name,era);
 CREATE TABLE atlas_footprints (
   version TEXT PRIMARY KEY REFERENCES atlas_versions(id),
   map_name TEXT NOT NULL, map_english TEXT NOT NULL, map_authority TEXT,
   locator TEXT REFERENCES countries(code)
 ) STRICT;
 CREATE INDEX atlas_map_names ON atlas_footprints(map_name,version);
 CREATE TABLE atlas_regions (
   version TEXT REFERENCES atlas_versions(id),
   current_code TEXT REFERENCES countries(code),
   priority INTEGER NOT NULL CHECK(priority>0), PRIMARY KEY(version,current_code)
 ) STRICT;
 CREATE INDEX region_readings ON atlas_regions(current_code,priority);
 CREATE TABLE atlas_events (
   year INTEGER NOT NULL CHECK(year<>0),
   origin TEXT NOT NULL REFERENCES atlas_entities(entity),
   target TEXT NOT NULL REFERENCES atlas_entities(entity),
   kind TEXT NOT NULL, explanation TEXT NOT NULL,
   PRIMARY KEY(origin,target,year,kind), CHECK(origin<>target)
 ) STRICT;
 CREATE INDEX by_target ON atlas_events(target,year);
 CREATE TABLE atlas_locations (
   version TEXT REFERENCES atlas_versions(id),
   current_code TEXT REFERENCES countries(code),
   PRIMARY KEY(version,current_code)
 ) STRICT;
 CREATE TABLE atlas_neighbors (
   version TEXT REFERENCES atlas_versions(id),
   neighbor TEXT REFERENCES atlas_versions(id),
   PRIMARY KEY(version,neighbor), CHECK(version<>neighbor)
 ) STRICT;
 CREATE TABLE wdi_series (
   code TEXT REFERENCES countries(code), metric TEXT NOT NULL,
   year INTEGER NOT NULL, value REAL NOT NULL,
   PRIMARY KEY(code,metric,year)
 ) STRICT;
 CREATE INDEX wdi_year ON wdi_series(metric,year,value DESC);
 INSERT INTO metadata VALUES
   ('historical_layers','André Ourednik and contributors · GPL-3.0 · https://moonflute.github.io/worldscountry/history/README.txt'),
   ('wdi_series','World Bank · World Development Indicators · https://databank.worldbank.org/source/world-development-indicators');
 `);
  const guide = read<Guide>("history/guide.json");
  const identifiers = new Map<string, string>();
  for (const [entity, rows] of Object.entries(guide.states)) {
    for (const [code] of rows) identifiers.set(code, entity);
  }
  const addEra = db.prepare("INSERT INTO atlas_eras VALUES(?,?,?,?,?)");
  const addEntity = db.prepare("INSERT OR IGNORE INTO atlas_entities VALUES(?,?)");
  const addVersion = db.prepare("INSERT INTO atlas_versions VALUES(?,?,?,?,?,?,?,?,?,?,?)");
  const footprint = db.prepare("INSERT INTO atlas_footprints VALUES(?,?,?,?,?)");
  const region = db.prepare("INSERT INTO atlas_regions VALUES(?,?,?)");
  const addEvent = db.prepare("INSERT INTO atlas_events VALUES(?,?,?,?,?)");
  const addLink = db.prepare("INSERT INTO atlas_locations VALUES(?,?)");
  const adjacent = db.prepare("INSERT INTO atlas_neighbors VALUES(?,?)");
  addEra.run("now", null, "현재", "현대 국가와 지역", "data/boundaries.json");
  for (const [name, c] of Object.entries(countries)) {
    addEntity.run(c.code, c.code);
    addVersion.run(
      c.code,
      c.code,
      "now",
      name,
      c.english,
      ...c.center,
      null,
      null,
      c.capitals.map((a) => a.ko).join(", ") || null,
      c.profile ?? null,
    );
  }
  for (const c of Object.values(countries))
    for (const neighbor of c.borders) adjacent.run(c.code, neighbor);
  for (const { year, title, summary } of eras) {
    const key = yearKey(year);
    const file = "history/" + year + ".json";
    const layer = read<HistoryLayer>(file);
    addEra.run(key, year, title, summary, file);
    const rules = changesFor(year);
    for (const [id, c] of Object.entries(layer.entries)) {
      // Single records stay separate unless a curated identity connects them.
      const entity = identifiers.get(id) ?? id;
      const rule = rules.get(c.name);
      const name = rule?.name ?? c.name;
      const [dates, capital, body] = articleFor(year, name) ?? [null, null, null];
      addEntity.run(entity, null);
      addVersion.run(
        id,
        entity,
        key,
        name,
        rule?.english ?? c.english,
        ...c.center,
        rule ? (rule.subject ?? null) : c.subject,
        dates,
        capital,
        body,
      );
      footprint.run(id, c.name, c.english, c.subject, c.locator ?? null);
      for (const code of c.links) addLink.run(id, code);
    }
    for (const [iso, ids] of regionalPaths(year, layer.entries))
      ids.forEach((id, i) => region.run(id, iso, i + 1));
    const shapes = layer.objects.countries.geometries;
    neighbors(shapes).forEach((list, i) =>
      list.forEach((j) => adjacent.run(String(shapes[i].id), String(shapes[j].id))),
    );
  }
  for (const event of guide.events) addEvent.run(...event);
  chronicle(db);
  borderIndex(db);
  const addStat = db.prepare("INSERT INTO wdi_series VALUES(?,?,?,?)");
  const { years, series } = read<{
    years: number[];
    series: Record<string, Record<string, (number | null)[]>>;
  }>("data/trends.json");
  for (const [code, metrics] of Object.entries(series)) {
    for (const [metric, values] of Object.entries(metrics)) {
      values.forEach((value, i) => {
        if (value !== null) addStat.run(code, metric, years[i], value);
      });
    }
  }
}
