import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalog } from "../src/data/catalog.ts";
import { newRound, answer, advance, optionText, eligible } from "../src/quiz/game.ts";

const { countries } = createCatalog(JSON.parse(readFileSync("public/data/countries.json", "utf8")));
for (const mode of ["flag", "capital", "map", "mixed"] as const) {
  test(mode + " questions are answerable, distinct, and scored once", () => {
    let round = newRound(countries, mode);
    assert.equal(round.questions.length, 10);
    assert.equal(new Set(round.questions.map((q) => q.target.code)).size, 10);
    assert.equal(new Set(round.questions.map((q) => q.kind)).size, mode === "mixed" ? 3 : 1);
    for (const q of round.questions) {
      assert.ok(q.target.unMember && eligible(q.target, q.kind));
      if (q.kind === "map") {
        assert.equal(q.options.length, 0);
        assert.ok(q.target.areaKm2 >= 50000);
      } else {
        assert.equal(q.options.length, 4);
        assert.ok(q.options.includes(q.target));
        const names = q.options.map((c) => optionText(q.kind, c));
        assert.equal(new Set(names).size, 4);
        assert.ok(names.every((n) => n));
        if (q.kind === "capital") assert.ok(q.options.every((c) => c.capitals.length === 1));
      }
      assert.equal(advance(round), round);
      round = answer(round, q.target);
      assert.equal(answer(round, null), round);
      assert.equal(round.answers[round.index].correct, true);
      round = advance(round);
    }
    assert.equal(round.index, 10);
    assert.equal(advance(round), round);
    assert.equal(answer(round, null), round);
  });
}
test("wrong, skipped and retried questions keep their country and type", () => {
  let round = newRound(countries, "mixed");
  for (const [index, q] of round.questions.entries()) {
    const wrong = (q.kind === "map" ? countries : q.options).find((c) => c !== q.target)!;
    round = advance(answer(round, index === 1 ? null : index === 2 ? wrong : q.target));
  }
  const wrong = round.answers.filter((a) => !a.correct);
  assert.equal(wrong.length, 2);
  const retry = newRound(
    countries,
    "mixed",
    wrong.map((a) => a.question),
  );
  assert.equal(retry.answers.length, 0);
  assert.equal(retry.questions.length, 2);
  for (const q of retry.questions)
    assert.ok(wrong.some((a) => a.question.target === q.target && a.question.kind === q.kind));
});
