import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalog } from "../src/data/catalog.ts";
import { worldRank, metrics, metricValue } from "../src/data/rankings.ts";
import { levels } from "../src/data/difficulty.ts";
import { continents, newRound, rankOptions, retryMistakes } from "../src/quiz/game.ts";
import { answer, advance } from "../src/quiz/scoring.ts";

const { countries, byCode } = createCatalog(
  JSON.parse(readFileSync("public/data/countries.json", "utf8")),
);
const southKorea = byCode.get("KOR")!;

test("rankings exclude non-members and other dates and use shared ranks for equal values", () => {
  const sample = [
    southKorea,
    byCode.get("USA")!,
    byCode.get("PRK")!,
    { ...southKorea, code: "same" },
    { ...southKorea, population: null },
    { ...southKorea, population: { ...southKorea.population!, year: 2000 } },
    { ...southKorea, unMember: false, population: { ...southKorea.population!, value: 2e9 } },
  ];
  assert.deepEqual(worldRank(sample, southKorea, "population"), { rank: 2, count: 4 });
  assert.deepEqual(worldRank(sample, sample[2], "population"), { rank: 4, count: 4 });
  assert.equal(worldRank(sample, sample[4], "population"), undefined);
  assert.equal(worldRank(sample, sample[6], "population"), undefined);
  assert.deepEqual(worldRank(sample, sample[5], "population"), { rank: 1, count: 1 });
  for (const metric of metrics) {
    assert.deepEqual(worldRank(countries, southKorea, metric), {
      rank: { population: 29, gdp: 12, area: 107 }[metric],
      count: 193,
    });
  }
});
test("rank options narrow by difficulty without off-table choices even at either end", () => {
  for (const difficulty of levels)
    for (let rank = 1; rank <= 193; rank++) {
      for (const rand of [0, 0.49, 0.51, 0.999]) {
        const values = rankOptions(rank, 193, difficulty, () => rand).sort((a, b) => a - b);
        assert.equal(values.length, 4);
        assert.ok(values.includes(rank) && values[0] >= 1 && values.at(-1)! <= 193);
        for (let i = 1; i < 4; i++) {
          const gap = values[i] - values[i - 1];
          const [min, max] = { 하: [27, 43], 중: [10, 19], 상: [2, 6] }[difficulty];
          assert.ok(gap >= min && gap <= max);
        }
      }
    }
  assert.deepEqual(rankOptions(1, 3, "하", () => 0).sort(), [1, 2, 3]);
});

test("a regional rank quiz uses the world table, validates submissions, and retries the same choices", () => {
  for (const metric of metrics) {
    const sorted = countries
      .filter((c) => c.unMember)
      .map((c) => metricValue(c, metric))
      .sort((a, b) => b - a);
    for (const continent of continents)
      for (const difficulty of levels) {
        let r = newRound(countries, "rank", { metric, continent, difficulty });
        for (const q of r.questions) {
          assert.ok(q.kind === "rank");
          assert.equal(q.rank, sorted.indexOf(metricValue(q.target, metric)) + 1);
          assert.equal(q.count, 193);
          assert.ok(q.ranks.includes(q.rank));
          for (const invalid of [0, 1.1, NaN, 194, q.target]) assert.equal(answer(r, invalid), r);
          assert.ok(answer(r, q.rank).answers[r.index].correct);
          assert.ok(!answer(r, null).answers[r.index].correct);
          r = advance(
            answer(
              r,
              q.ranks.find((n) => n !== q.rank)!,
            ),
          );
        }
        const retry = retryMistakes(r);
        assert.equal(retry.questions.length, r.questions.length);
        for (const next of retry.questions) {
          const original = r.questions.find((q) => q.target === next.target)!;
          assert.ok(next.kind === "rank" && original.kind === "rank");
          assert.equal(next.rank, original.rank);
          assert.deepEqual(new Set(next.ranks), new Set(original.ranks));
        }
      }
  }
});
