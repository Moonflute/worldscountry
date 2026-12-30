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
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    db.close();
  }
});
