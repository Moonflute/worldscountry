import type { Country } from "../data/catalog.ts";
import { defaults, newRound, type Round, type Settings } from "./game.ts";
import { advance } from "./scoring.ts";

export const maxLives = 3;
const kst = 9 * 60 * 60 * 1000;
export function koreaDay(now = Date.now()) {
  return new Date(now + kst).toISOString().slice(0, 10);
}

export function dayLabel(day: string) {
  return Number(day.slice(5, 7)) + "월 " + Number(day.slice(8)) + "일";
}

// A local, repeatable stream for every random choice, including distractors.
// Korea's day and ISO code ordering are independent of the browser's locale.
export function dailyRound(countries: Country[], day = koreaDay()): Round {
  let state = Number(day.replaceAll("-", ""));
  const random = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  const ordered = [...countries].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  return { ...newRound(ordered, "mixed", defaults, { random }), challenge: { kind: "daily", day } };
}

export function remainingRound(countries: Country[], conquered: ReadonlySet<string>): Round {
  return {
    ...newRound(countries, "mixed", defaults, { exclude: conquered }),
    challenge: { kind: "remaining" },
  };
}

export function survivalRound(countries: Country[], settings: Settings = defaults): Round {
  return {
    ...newRound(countries, "mixed", settings),
    challenge: { kind: "survival", lives: maxLives, score: 0 },
  };
}

// Never retain a growing list of answers in survival mode. Keep at most
// one batch, carrying just lives and score across the boundary.
export function nextQuestion(round: Round, countries: Country[]): Round {
  const next = advance(round);
  const game = round.challenge;
  if (next === round || game?.kind !== "survival" || !game.lives || next.index < next.questions.length)
    return next;
  const batch = newRound(countries, "mixed", round);
  const q = batch.questions;
  if (q.length > 1 && q[0].target.code === round.questions[round.index].target.code) {
    [q[0], q[1]] = [q[1], q[0]];
  }
  return { ...batch, challenge: game };
}
