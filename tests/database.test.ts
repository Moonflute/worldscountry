import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { populate } from "../scripts/database.ts";

test("SQLite export supports lookup, joins, and GDP quizzes without external files", () => {
  const db = new DatabaseSync(":memory:");
  try {
    populate(db);
    const lookup = db.prepare(`SELECT c.name, c.code, capitals.ko, flags.emoji, flags.svg
      FROM names AS n JOIN countries c USING(code)
      JOIN capitals USING(code) JOIN flags USING(code) WHERE n.name=?`);
    for (const name of ["한국", "대한민국", "kr", "South Korea", "KOR"]) {
      const row = lookup.get(name)!;
      assert.deepEqual([row.name, row.code, row.ko, row.emoji], ["대한민국", "KOR", "서울", "🇰🇷"]);
      assert.match(String(row.svg), /<svg/);
    }
    assert.equal(db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 250);
    assert.equal(db.prepare("SELECT neighbor FROM borders WHERE code='KOR'").get()?.neighbor, "PRK");
    const gdp = db
      .prepare(
        `SELECT name, value FROM statistics JOIN countries USING(code)
      WHERE metric='gdp' AND year=2024 AND un_member=1 ORDER BY value DESC`,
      )
      .all();
    assert.equal(gdp.length, 193);
    assert.equal(gdp[0].name, "미국");
    assert.equal(db.prepare("SELECT count(*) AS n FROM quiz_groups").get()?.n, 250);
    assert.equal(
      db
        .prepare("SELECT difficulty FROM countries JOIN quiz_groups USING(code) WHERE name='대한민국'")
        .get()?.difficulty,
      "하",
    );
    assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 5);
    assert.ok(Number(db.prepare("SELECT COUNT(*) n FROM atlas_border_frames").get()?.n) > 550);
    assert.equal(
      db
        .prepare(
          "SELECT count(*) n FROM atlas_calendar c WHERE 1<>(SELECT count(*) FROM atlas_border_frames f WHERE c.year BETWEEN f.from_year AND f.to_year AND c.era=f.era)",
        )
        .get()?.n,
      0,
    );
    const territory = db.prepare(
      "SELECT map_file,variant,name,version FROM atlas_borders_by_year WHERE year=? AND name=?",
    );
    const earlier = territory.get(474, "고구려")!;
    const later = territory.get(475, "고구려")!;
    assert.equal(earlier.map_file, "history/borders/400.json");
    assert.equal(earlier.version, later.version);
    assert.notEqual(earlier.variant, later.variant);
    assert.ok(territory.get(1807, "바르샤바 공국"));
    assert.equal(territory.get(1795, "폴란드 리투아니아 연방"), undefined);
    assert.equal(
      db.prepare("SELECT place FROM atlas_border_events WHERE id='hanseong'").get()?.place,
      "한성",
    );
    assert.equal(db.prepare("SELECT COUNT(*) n FROM atlas_eras").get()?.n, 67);
    assert.equal(
      db.prepare("SELECT COUNT(*) n FROM atlas_versions WHERE era='now' AND profile IS NOT NULL").get()
        ?.n,
      250,
    );
    assert.equal(
      db.prepare("SELECT COUNT(*) n FROM atlas_versions WHERE entity='joseon'").get()?.n,
      19,
    );
    assert.equal(
      db.prepare("SELECT name FROM atlas_versions WHERE era='bc3000' AND entity='indus'").get()?.name,
      "인더스 문명",
    );
    assert.equal(
      db.prepare("SELECT target FROM atlas_events WHERE origin='joseon' AND year=1897").get()?.target,
      "korean-empire",
    );
    assert.equal(
      db
        .prepare("SELECT value FROM wdi_series WHERE year=1960 AND metric='population' AND code='KOR'")
        .get()?.value,
      25012374,
    );
    assert.equal(db.prepare("SELECT count(*) n FROM atlas_events WHERE origin='ussr'").get()?.n, 15);
    assert.equal(
      db.prepare("SELECT COUNT(*) n FROM atlas_locations WHERE version='H1500-055'").get()?.n,
      2,
    );
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    db.close();
  }
});

test("annual SQLite lookup resolves reference geometry, state, time-specific sources and wars independently", () => {
  const db = new DatabaseSync(":memory:");
  try {
    populate(db);
    assert.equal(db.prepare("PRAGMA integrity_check").get()?.integrity_check, "ok");
    assert.equal(db.prepare("SELECT count(*) AS n FROM atlas_calendar WHERE year=0").get()?.n, 0);
    const profile = db.prepare("SELECT * FROM atlas_by_year WHERE year=? AND name=?");
    const sg = profile.get(1965, "싱가포르")!;
    assert.equal(sg.entity, "SGP");
    assert.equal(sg.locator, "SGP");
    assert.equal(profile.get(1963, "말레이시아의 싱가포르주")?.locator, sg.locator);
    assert.notEqual(profile.get(1963, "말레이시아의 싱가포르주")?.entity, sg.entity);
    assert.equal(
      db
        .prepare(
          "SELECT count(*) AS n FROM atlas_by_year WHERE locator IS NOT NULL AND profile IS NULL AND context IS NULL",
        )
        .get()?.n,
      0,
    );
    const former = profile.get(1391, "고려")!;
    const next = profile.get(1392, "조선")!;
    assert.equal(former.version, next.version);
    assert.equal(former.entity, "goryeo");
    assert.equal(next.entity, "joseon");
    assert.equal(next.center_name, "개경");
    assert.equal(profile.get(1592, "조선")?.center_name, "한성");
    assert.equal(profile.get(230, "촉한")?.source_era, "300");
    assert.equal(profile.get(-221, "진 제국")?.map_name, "전한");
    assert.equal(profile.get(1592, "고려"), undefined);
    const terms = db.prepare("SELECT name,year,version FROM atlas_terms WHERE term=?");
    assert.equal(terms.get("웅진")?.year, 475);
    assert.equal(terms.get("사비")?.year, 538);
    assert.equal(terms.get("루비콘강")?.year, -49);
    assert.equal(terms.all("베르됭 조약").length, 3);
    assert.equal(terms.get("넬슨 만델라")?.name, "남아프리카 공화국");
    assert.equal(
      db.prepare("SELECT war FROM atlas_war_terms WHERE term=?").get("겨울전쟁")?.war,
      "winter",
    );
    assert.equal(
      db
        .prepare(
          `SELECT COUNT(*) AS n FROM atlas_terms t LEFT JOIN atlas_by_year v
      ON v.year=t.year AND v.version=t.version WHERE v.name IS NOT t.name`,
        )
        .get()?.n,
      0,
    );
    assert.equal(
      db.prepare("SELECT name FROM atlas_versions WHERE era='1930' AND name='바이마르 공화국'").get()
        ?.name,
      "바이마르 공화국",
    );
    for (const [y, name, entity] of [
      [916, "요", "liao-dynasty"],
      [1206, "델리 술탄국", "delhi"],
      [1924, "카자르 왕조", "qajar"],
      [1925, "팔라비 왕조", "pahlavi"],
      [1932, "만주국", "manchukuo"],
      [1963, "케냐", "KEN"],
      [1975, "앙골라", "AGO"],
    ] as const)
      assert.equal(profile.get(y, name)?.entity, entity);
    assert.equal(profile.get(1956, "이집트")?.authority, null);
    assert.equal(
      db.prepare("SELECT from_year FROM atlas_site_terms WHERE term='D-Day'").get()?.from_year,
      1944,
    );
    const imjin = db.prepare(
      "SELECT label FROM atlas_sites WHERE war='imjin' AND ? BETWEEN from_year AND to_year",
    );
    assert.ok(imjin.all(1592).some((row) => String(row.label).includes("한산도")));
    assert.ok(!imjin.all(1592).some((row) => String(row.label).includes("노량")));
    assert.ok(imjin.all(1598).some((row) => String(row.label).includes("노량")));
    assert.equal(
      db
        .prepare(
          "SELECT count(distinct side) AS n FROM atlas_participants WHERE war='ww2' AND 1942 BETWEEN from_year AND to_year",
        )
        .get()?.n,
      2,
    );
    const book = db.prepare(
      "SELECT s.title FROM atlas_article_sources a JOIN atlas_sources s ON s.id=a.source WHERE article=? AND kind='사료'",
    );
    assert.ok(
      book.all(profile.get(1446, "조선")!.article!).some((r) => String(r.title).includes("세종실록")),
    );
    assert.equal(
      db
        .prepare(
          "SELECT count(*) AS n FROM atlas_articles WHERE id NOT IN (SELECT DISTINCT article FROM atlas_by_year WHERE article IS NOT NULL)",
        )
        .get()?.n,
      0,
    );
    assert.equal(
      db
        .prepare(
          "SELECT count(*) AS n FROM atlas_wars w WHERE NOT EXISTS (SELECT 1 FROM atlas_war_sources s WHERE w.id=s.war)",
        )
        .get()?.n,
      0,
    );
  } finally {
    db.close();
  }
});
