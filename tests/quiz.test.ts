import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalog } from "../src/data/catalog.ts";
import type { Borders } from "../src/data/load.ts";
import { answer, advance } from "../src/quiz/scoring.ts";
import { levels, difficultyOf } from "../src/data/difficulty.ts";
import groups from "../src/data/quiz-groups.json" with { type: "json" };
import {
  continents,
  countriesInScope,
  eligible,
  inContinent,
  newRound,
  optionText,
  questionCount,
  retryMistakes,
  titles,
  type Mode,
  type Question,
} from "../src/quiz/game.ts";
import {
  answerRange,
  errorText,
  metrics,
  metricValue,
  valueLabel,
  parseEstimate,
  percentText,
  tolerances,
  withinTolerance,
} from "../src/quiz/metrics.ts";
import { silhouette } from "../src/quiz/silhouette.ts";
import { regionViews } from "../src/quiz/regions.ts";
import { frame, viewForRegion } from "../src/atlas/camera.ts";
const { countries, byCode } = createCatalog(
  JSON.parse(readFileSync("public/data/countries.json", "utf8")),
);
const borders: Borders = JSON.parse(readFileSync("public/data/boundaries.json", "utf8"));
const correct = (q: Question) =>
  q.kind === "estimate" ? metricValue(q.target, q.metric) : q.kind === "rank" ? q.rank : q.target;

test("continental filters partition all 193 UN members and have usable map centers", () => {
  const members = countries.filter((c) => c.unMember);
  for (const c of members)
    assert.equal(
      continents.slice(1).filter((continent) => inContinent(c, continent)).length,
      1,
      c.code,
    );
  assert.ok(inContinent(byCode.get("CUB")!, "북아메리카"));
  assert.ok(inContinent(byCode.get("PAN")!, "북아메리카"));
  assert.ok(!inContinent(byCode.get("BRA")!, "북아메리카"));
  for (const region of Object.values(regionViews)) {
    if (!region) continue;
    for (const mode of ["map", "globe"] as const) {
      const camera = viewForRegion(mode, frame(375, 620, false), region);
      assert.equal(camera.lon, region.lon);
      assert.equal(camera.lat, region.lat);
      assert.ok(Number.isFinite(camera.scale) && camera.scale > 0);
    }
  }
});

for (const mode of Object.keys(titles) as Mode[]) {
  test(mode + " respects every scope, never repeats targets and scores each answer once", () => {
    for (const continent of continents) {
      for (const metric of metrics) {
        const settings = { continent, metric, difficulty: "전체" as const };
        let round = newRound(countries, mode, settings);
        assert.equal(round.continent, continent);
        assert.equal(
          round.questions.length,
          questionCount(countriesInScope(countries, settings), mode, metric),
        );
        const count =
          mode === "map" && continent === "오세아니아"
            ? 3
            : mode === "map" && continent === "북아메리카"
              ? 9
              : mode === "shape" && continent === "오세아니아"
                ? 7
                : 10;
        assert.equal(round.questions.length, count, continent);
        assert.equal(new Set(round.questions.map((q) => q.target.code)).size, count);
        assert.equal(new Set(round.questions.map((q) => q.kind)).size, mode === "mixed" ? 7 : 1);
        for (const q of round.questions) {
          assert.ok(eligible(q.target, q.kind, "metric" in q ? q.metric : metric));
          assert.ok([q.target, ...q.options].every((c) => inContinent(c, continent) && c.unMember));
          const names = q.options.map((c) => optionText(q.kind, c));
          assert.equal(new Set(names).size, names.length);
          assert.ok(names.every(Boolean));
          if (q.kind === "map" || q.kind === "estimate" || q.kind === "rank")
            assert.equal(q.options.length, 0);
          else {
            assert.equal(q.options.length, q.kind === "compare" ? 2 : 4);
            assert.ok(q.options.includes(q.target));
          }
          if (q.kind === "map") assert.ok(q.target.areaKm2 >= 50000);
          if (q.kind === "capital") assert.ok(q.options.every((c) => c.capitals.length === 1));
          if ("metric" in q && mode !== "mixed") assert.equal(q.metric, metric);
          if (q.kind === "estimate") assert.equal(q.difficulty, difficultyOf(q.target.code));
          if (q.kind === "compare") {
            const other = q.options.find((c) => c !== q.target)!;
            assert.ok(metricValue(q.target, q.metric) > metricValue(other, q.metric));
          }
          assert.equal(advance(round), round);
          round = answer(round, correct(q));
          assert.equal(answer(round, null), round);
          assert.ok(round.answers[round.index].correct);
          round = advance(round);
        }
        assert.equal(round.index, count);
        assert.equal(advance(round), round);
        assert.equal(answer(round, null), round);
      }
    }
  });
}

test("each country belongs to one editable difficulty group", () => {
  const codes = new Set<string>();
  for (const level of levels) {
    for (const [code, name] of Object.entries(groups[level])) {
      assert.ok(!codes.has(code), code);
      assert.equal(difficultyOf(code), level);
      assert.equal(byCode.get(code)?.name, name);
      codes.add(code);
    }
  }
  assert.equal(codes.size, countries.length);
  assert.equal(difficultyOf("KOR"), "하");
  assert.equal(difficultyOf("NPL"), "중");
  assert.equal(difficultyOf("KIR"), "상");
  assert.equal(difficultyOf("missing"), undefined);
});

test("difficulty and continent both apply to targets, distractors, and pairs even for short rounds", () => {
  for (const continent of continents)
    for (const difficulty of levels)
      for (const metric of metrics) {
        const settings = { continent, metric, difficulty };
        const scope = countriesInScope(countries, settings);
        for (const mode of Object.keys(titles) as Mode[]) {
          const { questions } = newRound(countries, mode, settings);
          const label = [continent, difficulty, metric, mode].join(" ");
          assert.ok(questions.length > 0 && questions.length <= Math.min(10, scope.length), label);
          assert.equal(questions.length, questionCount(scope, mode, metric), label);
          assert.equal(new Set(questions.map((q) => q.target.code)).size, questions.length, label);
          for (const q of questions) {
            for (const c of [q.target, ...q.options]) {
              assert.ok(
                c.unMember && inContinent(c, continent) && difficultyOf(c.code) === difficulty,
                label,
              );
            }
            if ("metric" in q) assert.equal(q.difficulty, difficulty);
            if (q.kind === "map" && !eligible(q.target, "map")) {
              assert.ok(q.target.areaKm2 >= 10000 && !scope.some((c) => eligible(c, "map")), label);
            } else assert.ok(eligible(q.target, q.kind, "metric" in q ? q.metric : metric), label);
            if (q.kind === "map" || q.kind === "estimate" || q.kind === "rank") continue;
            assert.ok(
              q.options.length >= 2 && q.options.length <= 4 && q.options.includes(q.target),
              label,
            );
            if (q.kind === "compare") {
              assert.equal(q.options.length, 2);
              const other = q.options.find((c) => c !== q.target)!;
              assert.ok(metricValue(q.target, q.metric) > metricValue(other, q.metric), label);
            }
          }
        }
      }
  const pair = countriesInScope(countries, {
    continent: "오세아니아",
    difficulty: "하",
    metric: "gdp",
  });
  assert.equal(questionCount(pair, "compare", "gdp"), 1);
  assert.equal(questionCount(pair, "shape", "gdp"), 2);
  assert.equal(questionCount(pair, "mixed", "gdp"), 2);
});

test("different metric amounts have distinct answer labels", () => {
  for (const metric of metrics) {
    const members = countries.filter((c) => eligible(c, "compare", metric));
    const values = new Set(members.map((c) => metricValue(c, metric)));
    const labels = new Set(members.map((c) => valueLabel(metric, c)));
    assert.equal(labels.size, values.size, metric);
  }
});

test("retry preserves the original metric, pair, scope, and skipped shape", () => {
  let round = newRound(countries, "mixed", { continent: "유럽", metric: "area", difficulty: "중" });
  for (const q of round.questions) {
    const guess =
      q.kind === "shape" || q.kind === "rank"
        ? null
        : q.kind === "estimate"
          ? 1
          : q.kind === "compare"
            ? q.options.find((c) => c !== q.target)!
            : q.target;
    round = advance(answer(round, guess));
  }
  const wrong = round.answers.filter((a) => !a.correct);
  assert.ok(wrong.length >= 3);
  const retry = retryMistakes(round);
  assert.equal(retry.answers.length, 0);
  assert.equal(retry.questions.length, wrong.length);
  assert.equal(retry.continent, "유럽");
  assert.equal(retry.difficulty, "중");
  for (const q of retry.questions) {
    const original = wrong.find((a) => a.question.target === q.target)!.question;
    assert.equal(q.kind, original.kind);
    assert.deepEqual(new Set(q.options), new Set(original.options));
    if ("metric" in q) {
      assert.ok("metric" in original);
      assert.equal(q.metric, original.metric);
      assert.equal(q.difficulty, original.difficulty);
    }
  }
});

test("each level accepts both boundaries and distinguishes rounded near misses", () => {
  assert.deepEqual(tolerances, { 하: 30, 중: 20, 상: 10 });
  for (const level of levels) {
    const margin = tolerances[level] / 100;
    for (const actual of [2.02, 100, 10300000, 2991024140213.88]) {
      for (const sign of [-1, 1]) {
        assert.ok(withinTolerance(actual * (1 + sign * margin), actual, level));
        assert.ok(!withinTolerance(actual * (1 + sign * (margin + 0.000001)), actual, level));
      }
    }
    const limit = 10000 + tolerances[level] * 100;
    assert.equal(errorText(limit, 10000, level), tolerances[level] + "%");
    assert.equal(errorText(limit + 1, 10000, level), tolerances[level] + "% 초과");
    const range = answerRange(10000, "population", level);
    assert.equal(range.low, 20000 - limit);
    assert.equal(range.high, limit);
  }
});

test("all displayed estimate ranges have accepted endpoints", () => {
  for (const difficulty of levels)
    for (const metric of metrics)
      for (const c of countries.filter((c) => eligible(c, "estimate", metric))) {
        const actual = metricValue(c, metric);
        const { low, high, divisor } = answerRange(actual, metric, difficulty);
        assert.ok(low < actual && actual < high);
        for (const n of [low, high]) {
          const typed = Number((n / divisor).toFixed(2)) * divisor;
          assert.ok(withinTolerance(typed, actual, difficulty), c.code + " " + metric);
        }
      }
});

test("estimate scoring follows the country level in every round and on retry", () => {
  for (const difficulty of ["전체", ...levels] as const)
    for (const metric of metrics) {
      const settings = { continent: "전 세계" as const, difficulty, metric };
      let round = newRound(countries, "estimate", settings);
      for (const q of round.questions) {
        assert.ok(q.kind === "estimate");
        assert.equal(q.difficulty, difficultyOf(q.target.code));
        const actual = metricValue(q.target, metric);
        for (const error of [5, 15, 25, 35]) {
          const guess = actual * (1 + error / 100);
          const attempt = answer(round, metric === "population" ? Math.round(guess) : guess);
          assert.equal(attempt.answers[round.index].correct, error < tolerances[q.difficulty]);
        }
        round = advance(answer(round, null));
      }
      const retry = retryMistakes(round);
      assert.deepEqual(
        new Set(retry.questions.map((q) => q.target)),
        new Set(round.questions.map((q) => q.target)),
      );
      for (const q of retry.questions) {
        assert.ok(q.kind === "estimate");
        assert.equal(q.difficulty, difficultyOf(q.target.code));
      }
    }
});

test("invalid guesses do not advance a question", () => {
  const round = newRound(countries, "estimate");
  for (const invalid of [0, NaN, -100, 1.5, Infinity, countries[0]])
    assert.equal(answer(round, invalid), round);
  assert.equal(answer(round, null).answers[0].correct, false);
  const choices = newRound(countries, "compare");
  assert.equal(answer(choices, 34), choices);
});

test("decimal and grouped guesses convert to people, current USD or square km", () => {
  assert.equal(parseEstimate(" 5,100 ", "population", 4), 51000000);
  assert.equal(parseEstimate("0.51", "population", 8), 51000000);
  assert.equal(parseEstimate("５１００", "population", 4), 51000000);
  assert.equal(parseEstimate("1.88", "gdp", 12), 1880000000000);
  assert.equal(parseEstimate("18,800", "gdp", 8), 1880000000000);
  assert.equal(parseEstimate("10.01", "area", 4), 100100);
  assert.equal(parseEstimate("2.02", "area", 0), 2.02);
  for (const invalid of ["", "-1", "1.2", "0", "1e3", "NaN", "1,00", "10명", "1.2.3"]) {
    assert.equal(parseEstimate(invalid, "population", 0), null, invalid);
  }
  assert.equal(parseEstimate("1", "area", 8), null);
});

test("whole-world comparisons stay in the requested gap bands and mix levels evenly", () => {
  const bands = { 하: [50, 100], 중: [20, 40], 상: [0, 10] };
  for (const metric of metrics)
    for (const difficulty of ["전체", ...levels] as const) {
      const { questions } = newRound(countries, "compare", {
        continent: "전 세계",
        difficulty,
        metric,
      });
      const counts = { 하: 0, 중: 0, 상: 0 };
      for (const q of questions) {
        assert.ok(q.kind === "compare");
        counts[q.difficulty]++;
        const larger = metricValue(q.target, metric);
        const other = metricValue(
          q.options.find((c) => c !== q.target)!,
          metric,
        );
        const gap = (100 * (larger - other)) / larger;
        const [min, max] = bands[q.difficulty];
        assert.ok(gap > 0 && gap >= min && gap <= max, [q.difficulty, metric, gap].join(" "));
      }
      if (difficulty === "전체") assert.deepEqual(Object.values(counts).sort(), [3, 3, 4]);
      else assert.equal(counts[difficulty], 10);
    }
});

test("when hard pairs are scarce, take the closest remaining relative gap without reusing a winner", () => {
  const values = [10, 20, 25, 30, 36, 45, 55, 67, 82, 100, 120, 150];
  const smallPool = countries
    .filter((c) => c.unMember && difficultyOf(c.code) === "상")
    .slice(0, values.length)
    .map((c, i) => ({ ...c, areaKm2: values[i] }));
  const { questions } = newRound(smallPool, "compare", {
    continent: "전 세계",
    difficulty: "상",
    metric: "area",
  });
  // Every gap exceeds 10%. Of the 11 possible winners, 20 has the worst
  // relative gap (50%) despite an absolute difference of only 10.
  assert.deepEqual(
    questions.map((q) => q.target.areaKm2).sort((a, b) => a - b),
    values.slice(2),
  );
  for (const q of questions) {
    const rival = q.options.find((c) => c !== q.target)!;
    assert.equal(
      rival.areaKm2,
      Math.max(...smallPool.filter((c) => c.areaKm2 < q.target.areaKm2).map((c) => c.areaKm2)),
    );
  }
});

test("rounding comparison gaps never implies a tie or a zero-valued country", () => {
  assert.equal(percentText(0.035), "0.1% 미만");
  assert.equal(percentText(99.996), "99.9% 초과");
  assert.equal(percentText(100), "100%");
});

test("comparisons reject ties, missing records and mismatched years", () => {
  const [base, other] = countries.filter((c) => c.unMember);
  const testCountries = [
    base,
    { ...other, population: base.population },
    { ...other, population: null },
    { ...other, population: { ...other.population!, year: 2020 } },
  ];
  const round = newRound(testCountries, "compare");
  assert.equal(round.questions.length, 0);
});

test("offline country shapes produce finite centered SVG paths, including date-line islands", () => {
  for (const c of countries.filter((c) => eligible(c, "shape"))) {
    const path = silhouette(borders, c);
    assert.match(path, /^M.+Z$/, c.code);
    assert.doesNotMatch(path, /NaN|Infinity|undefined/, c.code);
    const points = [...path.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)];
    assert.ok(points.length >= 3, c.code);
    const x = points.map((p) => +p[1]),
      y = points.map((p) => +p[2]);
    assert.ok(Math.min(...x) >= 8 && Math.max(...x) <= 304, c.code);
    assert.ok(Math.min(...y) >= 8 && Math.max(...y) <= 168, c.code);
    assert.ok(Math.max(...x) - Math.min(...x) >= 100 || Math.max(...y) - Math.min(...y) >= 100, c.code);
  }
});
