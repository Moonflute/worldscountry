import type { Country } from "../data/catalog.ts";

export type Kind = "flag" | "capital" | "map";
export type Mode = Kind | "mixed";
export type Question = { kind: Kind; target: Country; options: Country[] };
export type Answer = { question: Question; choice: Country | null; correct: boolean };
export interface Round {
  mode: Mode;
  questions: Question[];
  answers: Answer[];
  index: number;
}
export const titles = {
  flag: "국기 맞히기",
  capital: "수도 맞히기",
  map: "지도에서 찾기",
  mixed: "섞어서 풀기",
};

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// The multiple choice pool needs one unambiguous capital per question.
// For map questions use countries with enough land to tap on a small screen.
export function eligible(c: Country, kind: Kind) {
  if (!c.unMember) return false;
  if (kind === "map") return c.areaKm2 >= 50000;
  if (kind === "capital")
    return (
      c.capitals.length === 1 &&
      !["NRU", "ISR", "YEM", "IDN", "MYS", "NLD", "BEN", "CIV", "TZA", "GNQ"].includes(c.code)
    );
  return true;
}

export function optionText(kind: Kind, country: Country) {
  return kind === "capital" ? country.capitals[0].ko : country.name;
}

function makeQuestion(countries: Country[], kind: Kind, target: Country): Question {
  if (kind === "map") return { kind, target, options: [] };
  const options = [target];
  const taken = new Set([optionText(kind, target)]);
  for (const other of shuffle(countries)) {
    if (!eligible(other, kind) || taken.has(optionText(kind, other))) continue;
    taken.add(optionText(kind, other));
    options.push(other);
    if (options.length === 4) break;
  }
  return { kind, target, options: shuffle(options) };
}

export function newRound(countries: Country[], mode: Mode, retry?: Question[]): Round {
  const kinds: Kind[] = ["flag", "capital", "map"];
  const sequence =
    mode === "mixed"
      ? shuffle(Array.from({ length: 10 }, (_, i) => kinds[i % 3]))
      : Array<Kind>(10).fill(mode);
  const pool = shuffle(countries);
  const questions = retry?.length
    ? shuffle(retry).map((q) => makeQuestion(countries, q.kind, q.target))
    : sequence.map((kind) => {
        const idx = pool.findIndex((c) => eligible(c, kind));
        const [target] = pool.splice(idx, 1);
        return makeQuestion(countries, kind, target);
      });
  return { questions, mode, index: 0, answers: [] };
}

export function answer(round: Round, choice: Country | null): Round {
  const question = round.questions[round.index];
  if (!question || round.answers[round.index]) return round;
  if (choice && question.kind !== "map" && !question.options.includes(choice)) return round;
  const result = { question, choice, correct: choice?.code === question.target.code };
  return { ...round, answers: [...round.answers, result] };
}

export function advance(round: Round): Round {
  if (!round.answers[round.index]) return round;
  return { ...round, index: round.index + 1 };
}
