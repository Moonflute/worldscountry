import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalog } from "../src/data/catalog.ts";
import { answer } from "../src/quiz/scoring.ts";
import {
  dailyRound,
  koreaDay,
  maxLives,
  nextQuestion,
  remainingRound,
  survivalRound,
} from "../src/quiz/challenges.ts";
import { countriesInScope, defaults, retryMistakes, type Question } from "../src/quiz/game.ts";
import { metricValue } from "../src/quiz/metrics.ts";

const { countries } = createCatalog(JSON.parse(readFileSync("public/data/countries.json", "utf8")));
const members = countriesInScope(countries, defaults);
const correct = (q: Question) =>
  q.kind === "estimate" ? metricValue(q.target, q.metric) : q.kind === "rank" ? q.rank : q.target;

test("the daily date changes exactly at Korea midnight, including year and leap day boundaries", () => {
  assert.equal(koreaDay(Date.parse("2026-12-31T14:59:59.999Z")), "2026-12-31");
  assert.equal(koreaDay(Date.parse("2026-12-31T15:00:00Z")), "2027-01-01");
  assert.equal(koreaDay(Date.parse("2024-02-28T15:00:00Z")), "2024-02-29");
});

test("daily topics, targets, metrics, and choices match across sessions and catalog orders", () => {
  const reversed = [...countries].reverse();
  let previous: string[] = [];
  for (let i = 1; i <= 31; i++) {
    const day = koreaDay(Date.UTC(2026, 4, i));
    const round = dailyRound(countries, day);
    assert.deepEqual(round.challenge, { kind: "daily", day });
    assert.deepEqual(round, dailyRound(reversed, day));
    const ids = round.questions.map((q) => q.target.code);
    assert.equal(ids.length, 10);
    assert.equal(new Set(ids).size, 10);
    assert.equal(new Set(round.questions.map((q) => q.kind)).size, 7);
    assert.notDeepEqual(ids, previous);
    previous = ids;
    const retry = retryMistakes(answer(round, null));
    assert.equal(retry.challenge, undefined);
    assert.equal(retry.questions.length, 1);
  }
});

test("survival ignores duplicate and invalid attempts, counts skips, and ends on the third miss", () => {
  let game = survivalRound(countries);
  assert.equal(nextQuestion(game, countries), game);
  assert.equal(answer(game, NaN), game);
  for (let misses = 1; misses <= maxLives; misses++) {
    const q = game.questions[game.index];
    const wrong = q.options.find((c) => c !== q.target) ?? null;
    const result = answer(game, misses === 1 ? null : wrong);
    assert.deepEqual(result.challenge, { kind: "survival", lives: maxLives - misses, score: 0 });
    assert.equal(result.answers[result.index].correct, false);
    assert.equal(answer(result, correct(q)), result);
    game = nextQuestion(result, countries);
    assert.equal(game.index, misses < maxLives ? misses : game.questions.length);
  }
  assert.equal(answer(game, null), game);
  assert.equal(nextQuestion(game, countries), game);
});

test("long survival games preserve filters and counters while discarding old questions", () => {
  for (const settings of [
    defaults,
    { ...defaults, continent: "오세아니아", difficulty: "하" } as const,
  ]) {
    const allowed = countriesInScope(countries, settings);
    let game = survivalRound(countries, settings);
    let misses = 0;
    let previous = "";
    for (let i = 0; i < 250; i++) {
      const q = game.questions[game.index];
      assert.ok(allowed.includes(q.target));
      assert.notEqual(q.target.code, previous);
      previous = q.target.code;
      const skip = i === 1 || i === 19;
      if (skip) misses++;
      game = nextQuestion(answer(game, skip ? null : correct(q)), countries);
      assert.deepEqual(game.challenge, {
        kind: "survival",
        lives: maxLives - misses,
        score: i + 1 - misses,
      });
      assert.equal(game.answers.length, game.index);
      assert.equal(game.questions.length, Math.min(10, allowed.length));
    }
  }
});

test("conquest draws each remaining UN member, even when the final country is tiny", () => {
  const captured = new Set<string>();
  for (const size of [...Array(19).fill(10), 3, 0]) {
    const round = remainingRound(countries, captured);
    assert.equal(round.questions.length, size);
    for (const q of round.questions) {
      assert.ok(q.target.unMember);
      assert.ok(!captured.has(q.target.code));
      captured.add(q.target.code);
    }
  }
  assert.equal(captured.size, 193);
  for (const country of members) {
    captured.delete(country.code);
    const round = remainingRound(countries, captured);
    assert.equal(round.questions.length, 1);
    const q = round.questions[0];
    assert.equal(q.target, country);
    if (q.kind !== "estimate" && q.kind !== "map" && q.kind !== "rank")
      assert.ok(q.options.length >= 2);
    assert.ok(answer(round, correct(q)).answers[0].correct);
    captured.add(country.code);
  }
});
