import { temporal } from "./temporal.ts";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { difficultyOf } from "../src/data/difficulty.ts";
import type { CountryDatabase } from "../src/data/catalog.ts";

// JSON is the editable source. Keep the structured data and derive tables for
// lookups, questions with multiple answers, land borders, and metric rankings.
export function populate(db: DatabaseSync) {
  const data: CountryDatabase = JSON.parse(readFileSync("public/data/countries.json", "utf8"));
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA user_version = 4;
    BEGIN;
    CREATE TABLE countries (
      name TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      iso2 TEXT UNIQUE NOT NULL,
      english TEXT NOT NULL,
      region TEXT NOT NULL,
      subregion TEXT NOT NULL,
      area_km2 REAL NOT NULL CHECK(area_km2>0),
      un_member INTEGER NOT NULL,
      landlocked INTEGER NOT NULL,
      government TEXT NOT NULL,
      record TEXT NOT NULL CHECK(json_valid(record))
    ) STRICT;
    CREATE TABLE quiz_groups (
      code TEXT PRIMARY KEY REFERENCES countries(code),
      difficulty TEXT NOT NULL CHECK(difficulty IN ('하','중','상'))
    ) STRICT;
    CREATE INDEX quiz_difficulty ON quiz_groups(difficulty);
    CREATE TABLE names (
      name TEXT COLLATE NOCASE NOT NULL,
      code TEXT REFERENCES countries(code) NOT NULL,
      PRIMARY KEY (name,code)
    ) STRICT;
    CREATE TABLE capitals (
      code TEXT REFERENCES countries(code) NOT NULL,
      ko TEXT NOT NULL,
      en TEXT NOT NULL,
      PRIMARY KEY (code,ko)
    ) STRICT;
    CREATE TABLE borders (
      code TEXT REFERENCES countries(code) NOT NULL,
      neighbor TEXT REFERENCES countries(code) NOT NULL,
      PRIMARY KEY (code,neighbor),
      CHECK (code<>neighbor)
    ) STRICT;
    CREATE TABLE flags (
      code TEXT PRIMARY KEY REFERENCES countries(code),
      emoji TEXT NOT NULL,
      svg TEXT NOT NULL
    ) STRICT;
    CREATE TABLE statistics (
      code TEXT REFERENCES countries(code) NOT NULL,
      metric TEXT NOT NULL,
      year INTEGER NOT NULL,
      value REAL NOT NULL,
      unit TEXT NOT NULL,
      source TEXT NOT NULL,
      indicator TEXT,
      PRIMARY KEY (code,metric,year)
    ) STRICT;
    CREATE INDEX ranking ON statistics(metric,year,value DESC);
    CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    INSERT INTO metadata VALUES
      ('license','ODbL 1.0 · https://opendatacommons.org/licenses/odbl/1-0/'),
      ('flag_license','MIT · https://github.com/lipis/flag-icons/blob/main/LICENSE'),
      ('sources','https://github.com/Moonflute/worldscountry#데이터-출처');
  `);
  const country = db.prepare("INSERT INTO countries VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  const group = db.prepare("INSERT INTO quiz_groups VALUES (?,?)");
  const alias = db.prepare("INSERT OR IGNORE INTO names VALUES (?,?)");
  const capital = db.prepare("INSERT INTO capitals VALUES (?,?,?)");
  const border = db.prepare("INSERT INTO borders VALUES (?,?)");
  const statistic = db.prepare("INSERT INTO statistics VALUES (?,?,?,?,?,?,?)");
  const flag = db.prepare("INSERT INTO flags VALUES (?,?,?)");
  for (const [name, c] of Object.entries(data)) {
    country.run(
      name,
      c.code,
      c.iso2,
      c.english,
      c.region,
      c.subregion,
      c.areaKm2,
      +c.unMember,
      +c.landlocked,
      c.government.type,
      JSON.stringify(c),
    );
    const level = difficultyOf(c.code);
    if (!level) throw new Error("Missing quiz group for " + c.code);
    group.run(c.code, level);
    for (const n of [name, c.english, c.officialName, c.code, c.iso2, ...c.aliases, ...c.nativeNames]) {
      if (n) alias.run(n, c.code);
    }
    for (const city of c.capitals) capital.run(c.code, city.ko, city.en);
    for (const [key, s] of Object.entries({ population: c.population, ...c.economy, ...c.society })) {
      if (s) statistic.run(c.code, key, s.year, s.value, s.unit, s.source, s.indicator ?? null);
    }
    flag.run(c.code, c.flag.emoji, readFileSync("public/" + c.flag.svg, "utf8"));
  }
  for (const c of Object.values(data)) {
    for (const neighbor of c.borders) border.run(c.code, neighbor);
  }
  temporal(db, data);
  db.exec("COMMIT");
}
