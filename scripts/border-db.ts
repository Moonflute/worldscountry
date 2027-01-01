import { readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { eras, stepYear, yearKey } from "../src/data/history.ts";
import type { BorderBook } from "../src/data/frontiers.ts";
import { comparisons } from "../src/data/border-time.ts";

// The older tables index reading material. This index answers a different
// question: which territory is drawn at a given date, and where is its shape?
export function borderIndex(db: DatabaseSync) {
  db.exec(`
 CREATE TABLE atlas_border_frames (
   from_year INTEGER PRIMARY KEY REFERENCES atlas_calendar(year),
   to_year INTEGER NOT NULL REFERENCES atlas_calendar(year),
   era TEXT NOT NULL REFERENCES atlas_eras(era),
   map_file TEXT NOT NULL, frame INTEGER NOT NULL,
   CHECK(from_year<=to_year), UNIQUE(era,frame)
 ) STRICT;
 CREATE TABLE atlas_border_shapes (
   era TEXT REFERENCES atlas_eras(era), variant INTEGER NOT NULL,
   code TEXT NOT NULL, version TEXT REFERENCES atlas_footprints(version),
   map_name TEXT NOT NULL, english TEXT NOT NULL, source INTEGER NOT NULL CHECK(source BETWEEN 0 AND 2),
   lon REAL NOT NULL CHECK(lon BETWEEN -180 AND 180), lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90),
   PRIMARY KEY(era,variant)
 ) STRICT, WITHOUT ROWID;
 CREATE INDEX border_shape_names ON atlas_border_shapes(map_name,era);
 CREATE TABLE atlas_border_spans (
   era TEXT NOT NULL, variant INTEGER NOT NULL,
   from_year INTEGER NOT NULL REFERENCES atlas_border_frames(from_year),
   to_year INTEGER NOT NULL REFERENCES atlas_calendar(year),
   PRIMARY KEY(era,variant,from_year), CHECK(from_year<=to_year),
   FOREIGN KEY(era,variant) REFERENCES atlas_border_shapes(era,variant)
 ) STRICT, WITHOUT ROWID;
 CREATE INDEX border_span_dates ON atlas_border_spans(era,from_year,to_year);
 CREATE TABLE atlas_border_events (
   id TEXT PRIMARY KEY, year INTEGER NOT NULL REFERENCES atlas_calendar(year),
   region TEXT NOT NULL, title TEXT NOT NULL,
   lon REAL NOT NULL, lat REAL NOT NULL, width REAL NOT NULL, height REAL NOT NULL,
   place TEXT NOT NULL, site_lon REAL NOT NULL, site_lat REAL NOT NULL
 ) STRICT;
 CREATE INDEX border_event_dates ON atlas_border_events(year,region);
 CREATE VIEW atlas_borders_by_year AS
   SELECT c.year, c.era, b.code, b.version, COALESCE(d.name,b.map_name) AS name,
          COALESCE(d.english,b.english) AS english, b.source, b.lon, b.lat,
          f.map_file, f.frame, b.variant, v.from_year, v.to_year
   FROM atlas_calendar c
   JOIN atlas_border_frames f ON f.era=c.era AND c.year BETWEEN f.from_year AND f.to_year
   JOIN atlas_border_spans v ON v.era=c.era AND c.year BETWEEN v.from_year AND v.to_year
   JOIN atlas_border_shapes b ON b.era=v.era AND b.variant=v.variant
   LEFT JOIN atlas_changes d ON b.version IS NOT NULL AND d.map_name=b.map_name
                    AND c.year BETWEEN d.from_year AND d.to_year;
 INSERT INTO metadata VALUES ('historical_borders',
   'Seshat Global History Databank · Cliopatria · CC BY 4.0 · https://github.com/Seshat-Global-History-Databank/cliopatria · edited and combined with Historical Basemaps');
  `);
  const frame = db.prepare("INSERT INTO atlas_border_frames VALUES(?,?,?,?,?)");
  const shape = db.prepare("INSERT INTO atlas_border_shapes VALUES(?,?,?,?,?,?,?,?,?)");
  const span = db.prepare("INSERT INTO atlas_border_spans VALUES(?,?,?,?)");
  const event = db.prepare("INSERT INTO atlas_border_events VALUES(?,?,?,?,?,?,?,?,?,?,?)");
  for (const { year, to } of eras) {
    const key = yearKey(year);
    const file = "history/borders/" + year + ".json";
    const book: BorderBook = JSON.parse(readFileSync("public/" + file, "utf8"));
    book.variants.forEach(([code, source, lon, lat], i) => {
      const original = book.entries[code];
      const { name, english } = original ?? book.extra[code];
      shape.run(key, i, code, original ? code : null, name, english, source, lon, lat);
    });
    // A persistent shape costs one interval, however many years it spans.
    const active = new Map<number, number>();
    book.frames.forEach(([year, indices], i) => {
      const end = book.frames[i + 1] ? stepYear(book.frames[i + 1][0], -1) : to;
      frame.run(year, end, key, file, i);
      for (const n of indices) if (!active.has(n)) active.set(n, year);
      const next = new Set(book.frames[i + 1]?.[1]);
      for (const [n, start] of active)
        if (!next.has(n)) {
          span.run(key, n, start, end);
          active.delete(n);
        }
    });
  }
  for (const { id, year, area, title, region: r, place, point } of comparisons)
    event.run(id, year, area, title, r.lon, r.lat, r.width, r.height, place, ...point);
}
