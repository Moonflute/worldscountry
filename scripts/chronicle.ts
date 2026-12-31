import type { DatabaseSync } from "node:sqlite";
import { eras, yearKey } from "../src/data/history.ts";
import { changes, wars } from "../src/data/chronicle.ts";
import { readings } from "../src/data/articles.ts";
import bibliography from "./history/references.json" with { type: "json" };
import { readFileSync } from "node:fs";
import type { HistoricalRow } from "../src/data/dictionary.ts";
import { keywordsFor } from "../src/data/aliases.ts";
import warTerms from "./history/war-terms.json" with { type: "json" };

// Resolve a year by joining a small calendar to immutable map footprints.
// Avoid duplicating all of the shapes and profiles for every year they span.
export function chronicle(db: DatabaseSync) {
  db.exec(`
 CREATE TABLE atlas_year_ranges (
   era TEXT PRIMARY KEY REFERENCES atlas_eras(era),
   from_year INTEGER NOT NULL UNIQUE CHECK(from_year<>0),
   to_year INTEGER NOT NULL UNIQUE CHECK(to_year<>0 AND to_year>=from_year),
   source_era TEXT NOT NULL REFERENCES atlas_eras(era)
 ) STRICT;
 CREATE TABLE atlas_calendar (
   year INTEGER PRIMARY KEY CHECK(year<>0),
   era TEXT NOT NULL REFERENCES atlas_year_ranges(era)
 ) STRICT;
 CREATE INDEX calendar_by_era ON atlas_calendar(era,year);
 CREATE TABLE atlas_sources (
   id TEXT PRIMARY KEY, title TEXT NOT NULL, url TEXT UNIQUE NOT NULL,
   kind TEXT NOT NULL CHECK(kind IN ('사료','유적','해설'))
 ) STRICT;
 CREATE TABLE atlas_articles (
   id TEXT PRIMARY KEY, name TEXT NOT NULL, from_year INTEGER, to_year INTEGER,
   period_label TEXT NOT NULL, center_name TEXT NOT NULL, body TEXT NOT NULL,
   CHECK((from_year IS NULL AND to_year IS NULL) OR
     (from_year IS NOT NULL AND to_year IS NOT NULL AND from_year<>0 AND to_year<>0 AND from_year<=to_year))
 ) STRICT;
 CREATE UNIQUE INDEX atlas_articles_default ON atlas_articles(name) WHERE from_year IS NULL;
 CREATE UNIQUE INDEX atlas_articles_dated ON atlas_articles(name,from_year,to_year);
 CREATE TABLE atlas_article_sources (
   article TEXT REFERENCES atlas_articles(id), source TEXT REFERENCES atlas_sources(id),
   PRIMARY KEY(article,source)
 ) STRICT;
 CREATE TABLE atlas_changes (
   id INTEGER PRIMARY KEY,
   from_year INTEGER NOT NULL CHECK(from_year<>0),
   to_year INTEGER NOT NULL CHECK(to_year<>0 AND from_year<=to_year),
   map_name TEXT NOT NULL, name TEXT NOT NULL, english TEXT NOT NULL,
   authority TEXT, body TEXT NOT NULL, guide TEXT REFERENCES atlas_versions(id),
   UNIQUE(map_name,from_year)
 ) STRICT;
 CREATE INDEX atlas_change_names ON atlas_changes(name,from_year,to_year);
 CREATE TABLE atlas_change_sources (
   change_id INTEGER REFERENCES atlas_changes(id), source TEXT REFERENCES atlas_sources(id),
   PRIMARY KEY(change_id,source)
 ) STRICT;
 CREATE TABLE atlas_wars (
   id TEXT PRIMARY KEY, title TEXT NOT NULL,
   from_year INTEGER NOT NULL CHECK(from_year<>0),
   to_year INTEGER NOT NULL CHECK(to_year<>0 AND from_year<=to_year),
   body TEXT NOT NULL
 ) STRICT;
 CREATE INDEX atlas_war_dates ON atlas_wars(from_year,to_year);
 CREATE TABLE atlas_war_sources (
   war TEXT REFERENCES atlas_wars(id), source TEXT REFERENCES atlas_sources(id),
   PRIMARY KEY(war,source)
 ) STRICT;
 CREATE TABLE atlas_participants (
   war TEXT REFERENCES atlas_wars(id), side TEXT CHECK(side IN ('A','B')),
   name TEXT NOT NULL, from_year INTEGER NOT NULL CHECK(from_year<>0),
   to_year INTEGER NOT NULL CHECK(to_year<>0 AND from_year<=to_year),
   PRIMARY KEY(war,side,name,from_year)
 ) STRICT;
 CREATE INDEX atlas_participant_names ON atlas_participants(name,from_year,to_year);
 CREATE TABLE atlas_sites (
   war TEXT REFERENCES atlas_wars(id),
   from_year INTEGER NOT NULL CHECK(from_year<>0),
   to_year INTEGER NOT NULL CHECK(to_year<>0 AND from_year<=to_year),
   lon REAL NOT NULL CHECK(lon BETWEEN -180 AND 180),
   lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90),
   label TEXT NOT NULL, PRIMARY KEY(war,from_year,label)
 ) STRICT;
 CREATE INDEX atlas_site_dates ON atlas_sites(from_year,to_year);
 CREATE TABLE atlas_site_terms (
   term TEXT NOT NULL, war TEXT NOT NULL, from_year INTEGER NOT NULL, label TEXT NOT NULL,
   PRIMARY KEY(term,war,from_year,label),
   FOREIGN KEY(war,from_year,label) REFERENCES atlas_sites(war,from_year,label)
 ) STRICT, WITHOUT ROWID;
 CREATE TABLE atlas_terms (
   term TEXT NOT NULL, name TEXT NOT NULL,
   version TEXT NOT NULL REFERENCES atlas_versions(id),
   year INTEGER NOT NULL REFERENCES atlas_calendar(year),
   topic TEXT NOT NULL,
   PRIMARY KEY(term,version,year,topic)
 ) STRICT, WITHOUT ROWID;
 CREATE TABLE atlas_war_terms (
   term TEXT NOT NULL, war TEXT NOT NULL REFERENCES atlas_wars(id),
   PRIMARY KEY(term,war)
 ) STRICT, WITHOUT ROWID;

 -- The version identifies a shape on a reference map. Only assign an entity
 -- to another year's label when the identity is preserved or explicitly linked.
 CREATE VIEW atlas_by_year AS
 WITH resolved AS (
   SELECT c.year,c.era,r.source_era,v.id AS version,p.map_name,p.locator,
          COALESCE(d.name,p.map_name) AS name, COALESCE(d.english,p.map_english) AS english,
          CASE WHEN d.id IS NULL THEN p.map_authority ELSE d.authority END AS authority,
          CASE WHEN COALESCE(d.name,p.map_name)=v.name THEN v.entity ELSE g.entity END AS entity,
          d.id AS change_id,d.body AS context,v.lon,v.lat
   FROM atlas_calendar c
   JOIN atlas_year_ranges r ON r.era=c.era
   JOIN atlas_versions v ON v.era=c.era
   JOIN atlas_footprints p ON p.version=v.id
   LEFT JOIN atlas_changes d ON d.map_name=p.map_name AND c.year BETWEEN d.from_year AND d.to_year
   LEFT JOIN atlas_versions g ON g.id=d.guide
 )
 SELECT r.*,a.id AS article,a.period_label,a.center_name,a.body AS profile
 FROM resolved r
 LEFT JOIN atlas_articles a ON a.name=r.name AND
   (r.year BETWEEN a.from_year AND a.to_year OR
       (a.from_year IS NULL AND NOT EXISTS(
         SELECT 1 FROM atlas_articles e WHERE e.name=r.name AND r.year BETWEEN e.from_year AND e.to_year
       )));
 INSERT INTO metadata VALUES
   ('chronology','Civil years, BCE negative, no year zero. Inclusive intervals use approximate historical map reconstructions.'),
   ('regional_paths','Curated reading links and geographic reference points do not establish succession. See atlas_events for typed relationships.'),
   ('locator','A non-null locator identifies a modern Natural Earth map unit used for orientation only. It does not establish historical limits, sea area or political continuity.'),
   ('war_scope','Selected periods, belligerents and representative locations only. Sites are not fronts or territorial control.');
`);
  const range = db.prepare("INSERT INTO atlas_year_ranges VALUES(?,?,?,?)");
  const calendar = db.prepare("INSERT INTO atlas_calendar VALUES(?,?)");
  for (const era of eras) {
    const key = yearKey(era.year);
    range.run(key, era.from, era.to, yearKey(era.sourceYear));
    for (let y = era.from; y <= era.to; y++) if (y !== 0) calendar.run(y, key);
  }
  const source = db.prepare("INSERT INTO atlas_sources VALUES(?,?,?,?)");
  for (const [key, [title, url, kind]] of Object.entries(bibliography))
    source.run(key, title, url, kind);
  const article = db.prepare("INSERT INTO atlas_articles VALUES(?,?,?,?,?,?,?)");
  const articleSource = db.prepare("INSERT INTO atlas_article_sources VALUES(?,?)");
  for (const a of readings) {
    article.run(a.key, a.name, a.from, a.to, ...a.note);
    for (const key of a.sources) articleSource.run(a.key, key);
  }
  const change = db.prepare("INSERT INTO atlas_changes VALUES(?,?,?,?,?,?,?,?,?)");
  const changeSource = db.prepare("INSERT INTO atlas_change_sources VALUES(?,?)");
  for (const [i, d] of changes.entries()) {
    change.run(
      i + 1,
      d.from,
      d.to,
      d.base,
      d.name,
      d.english,
      d.subject ?? null,
      d.text,
      d.guide ?? null,
    );
    for (const key of d.sources) changeSource.run(i + 1, key);
  }
  const war = db.prepare("INSERT INTO atlas_wars VALUES(?,?,?,?,?)");
  const link = db.prepare("INSERT INTO atlas_war_sources VALUES(?,?)");
  const member = db.prepare("INSERT INTO atlas_participants VALUES(?,?,?,?,?)");
  const site = db.prepare("INSERT INTO atlas_sites VALUES(?,?,?,?,?,?)");
  const siteTerm = db.prepare("INSERT INTO atlas_site_terms VALUES(?,?,?,?)");
  const warTerm = db.prepare("INSERT INTO atlas_war_terms VALUES(?,?)");
  for (const w of wars) {
    war.run(w.id, w.title, w.from, w.to, w.body);
    for (const source of w.sources) link.run(w.id, source);
    for (const side of ["a", "b"] as const) {
      for (const [name, start = w.from, end = w.to] of w[side])
        member.run(w.id, side.toUpperCase(), name, start, end);
    }
    for (const [start, end, x, y, label, aliases = []] of w.sites) {
      site.run(w.id, start, end, x, y, label);
      for (const term of new Set([label, ...aliases])) siteTerm.run(term, w.id, start, label);
    }
    for (const term of new Set([w.title, ...((warTerms as Record<string, string[]>)[w.id] ?? [])])) {
      warTerm.run(term, w.id);
    }
  }
  // A term can refer to different countries or dates. A dated topic takes
  // priority over the more general alias of the same name for that country.
  const rows = JSON.parse(readFileSync("public/history/find.json", "utf8")) as HistoricalRow[];
  const lookup = db.prepare("INSERT INTO atlas_terms VALUES(?,?,?,?,?)");
  for (const [id, year, name, en, moments = []] of rows) {
    const terms = new Set([name, en, ...keywordsFor(name)]);
    for (const [address, at, title, ...other] of moments) {
      for (const term of new Set([title, ...other])) {
        lookup.run(term, name, address.split("/").at(-1)!, at, title);
        terms.delete(term);
      }
    }
    for (const term of terms) lookup.run(term, name, id.split("/").at(-1)!, year, "");
  }
}
