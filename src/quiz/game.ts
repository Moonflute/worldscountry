import { worldRank } from "../data/rankings.ts";
import { difficultyOf, levels, type Difficulty } from "../data/difficulty.ts";
import type { Country } from "../data/catalog.ts";
import { metrics, metricValue, percentDifference, type Metric } from "./metrics.ts";

export const continents = [
  "전 세계",
  "아시아",
  "유럽",
  "아프리카",
  "북아메리카",
  "남아메리카",
  "오세아니아",
] as const;
export type Continent = (typeof continents)[number];
const kinds = ["flag", "capital", "shape", "map", "compare", "estimate", "rank"] as const;
export type Kind = (typeof kinds)[number];
export type Mode = Kind | "mixed";
export interface Settings {
  continent: Continent;
  difficulty: Difficulty | "전체";
  metric: Metric;
}
export const defaults: Settings = { continent: "전 세계", difficulty: "전체", metric: "population" };
type BasicTopic = { kind: "flag" | "capital" | "shape" | "map" };
type NumericTopic = { kind: "compare"; metric: Metric } | { kind: "estimate"; metric: Metric };
type RankTopic = { kind: "rank"; metric: Metric };
type Topic = BasicTopic | NumericTopic | RankTopic;
export type Question = (
  | BasicTopic
  | (NumericTopic & { difficulty: Difficulty })
  | (RankTopic & { difficulty: Difficulty; rank: number; count: number; ranks: number[] })
) & {
  target: Country;
  options: Country[];
};
export type Guess = Country | number | null;
export type Answer = {
  question: Question;
  choice: Country | null;
  estimate: number | null;
  correct: boolean;
};
export type Challenge =
  | { kind: "daily"; day: string }
  | { kind: "survival"; lives: number; score: number }
  | { kind: "remaining" };

export interface Round extends Settings {
  challenge?: Challenge;
  mode: Mode;
  questions: Question[];
  answers: Answer[];
  index: number;
}
export const titles = {
  flag: "국기 맞히기",
  capital: "수도 맞히기",
  shape: "나라 모양",
  map: "지도에서 찾기",
  compare: "두 나라 비교",
  estimate: "숫자 맞히기",
  rank: "순위 맞히기",
  mixed: "섞어서 풀기",
};
export const roundLength = 10;

type Random = () => number;
function shuffle<T>(items: readonly T[], random: Random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function inContinent(c: Country, continent: Continent) {
  if (continent === "전 세계") return true;
  if (c.region === "아메리카")
    return continent === (c.subregion === "남아메리카" ? "남아메리카" : "북아메리카");
  return c.region === continent;
}

export function countriesInScope(countries: Country[], settings: Settings) {
  return countries.filter(
    (c) =>
      c.unMember &&
      inContinent(c, settings.continent) &&
      (settings.difficulty === "전체" || difficultyOf(c.code) === settings.difficulty),
  );
}

export function eligible(c: Country, kind: Kind, metric: Metric = "population") {
  if (!c.unMember) return false;
  if (kind === "map") return c.areaKm2 >= 50000;
  // Very small states can be reduced to a few vertices in the offline layer.
  if (kind === "shape") return c.areaKm2 >= 1000;
  if (kind === "capital")
    return (
      c.capitals.length === 1 &&
      !["NRU", "ISR", "YEM", "IDN", "MYS", "NLD", "BEN", "CIV", "TZA", "GNQ"].includes(c.code)
    );
  if (kind === "compare" || kind === "estimate" || kind === "rank") {
    const value = metricValue(c, metric);
    return Number.isFinite(value) && value > 0;
  }
  return true;
}

export function optionText(kind: Kind, country: Country) {
  return kind === "capital" ? country.capitals[0].ko : country.name;
}

function topic(kind: Kind, metric: Metric): Topic {
  return kind === "compare" || kind === "estimate" || kind === "rank" ? { kind, metric } : { kind };
}

function poolFor(countries: Country[], item: Topic) {
  const pool = countries.filter((c) =>
    eligible(c, item.kind, "metric" in item ? item.metric : undefined),
  );
  // Some difficulty groups consist entirely of islands and small states.
  // The regional camera makes those reachable with a few zoom steps.
  if (item.kind === "map" && !pool.length) pool.push(...countries.filter((c) => c.areaKm2 >= 10000));
  if ((item.kind === "shape" || item.kind === "capital" || item.kind === "flag") && pool.length < 2)
    return { pool, targets: [] };
  if (item.kind !== "compare") return { pool, targets: pool };
  // Reserve at least one strictly smaller opponent for every correct answer.
  const smallest = Math.min(...pool.map((c) => metricValue(c, item.metric)));
  return { pool, targets: pool.filter((c) => metricValue(c, item.metric) > smallest) };
}

export function questionCount(pool: Country[], mode: Mode, metric: Metric) {
  if (mode === "mixed") return Math.min(roundLength, pool.length);
  return Math.min(roundLength, poolFor(pool, topic(mode, metric)).targets.length);
}

// Gap as a percentage of the larger number, independent of the metric's units.
const comparisonBands: Record<Difficulty, [number, number]> = {
  하: [50, 100],
  중: [20, 40],
  상: [0, 10],
};

function comparison(
  pool: Country[],
  available: Country[],
  metric: Metric,
  difficulty: Difficulty,
  random: Random,
): Question {
  const [min, max] = comparisonBands[difficulty];
  const rivals = shuffle(pool, random);
  let best: [Country, Country] | undefined;
  let distance = Infinity;
  // Choose both sides together. A random winner alone might have no close
  // rival, even when another valid pair falls squarely inside the band.
  search: for (const target of shuffle(available, random)) {
    const larger = metricValue(target, metric);
    for (const rival of rivals) {
      const smaller = metricValue(rival, metric);
      if (smaller >= larger) continue;
      const gap = percentDifference(smaller, larger);
      const miss = Math.max(0, min - gap, gap - max);
      if (miss >= distance) continue;
      distance = miss;
      best = [target, rival];
      if (miss === 0) break search;
    }
  }
  // A short continental round may only have a single pair left.
  if (!best) throw new Error("No smaller comparison opponent");
  return { kind: "compare", metric, difficulty, target: best[0], options: shuffle(best, random) };
}

// Grow a set of four valid, distinct positions around the true rank. Near
// either end of the table, use the side which still has room. The seeded
// generator is also used for these gaps and the display order in daily mode.
export function rankOptions(rank: number, count: number, difficulty: Difficulty, random: Random) {
  const [min, max] = { 하: [27, 43], 중: [10, 19], 상: [2, 6] }[difficulty];
  const choices = [rank];
  let left = rank - 1,
    right = count - rank;
  const length = Math.min(4, count);
  while (choices.length < length) {
    const reserve = length - choices.length - 1;
    const gap = Math.min(
      left + right - reserve,
      Math.max(left, right),
      min + Math.floor(random() * (max - min + 1)),
    );
    if (left >= gap && (right < gap || random() < 0.5)) {
      left -= gap;
      choices.push(left + 1);
    } else {
      right -= gap;
      choices.push(count - right);
    }
  }
  return shuffle(choices, random);
}

function makeQuestion(
  countries: Country[],
  pool: Country[],
  item: Exclude<Topic, { kind: "compare" }>,
  target: Country,
  random: Random,
): Question {
  if (item.kind === "estimate" || item.kind === "rank") {
    const difficulty = difficultyOf(target.code);
    if (!difficulty) throw new Error("Missing quiz group for " + target.code);
    if (item.kind === "rank") {
      const { rank, count } = worldRank(countries, target, item.metric)!;
      return {
        ...item,
        difficulty,
        target,
        rank,
        count,
        ranks: rankOptions(rank, count, difficulty, random),
        options: [],
      };
    }
    return { ...item, difficulty, target, options: [] };
  }
  if (item.kind === "map") return { ...item, target, options: [] };
  const options = [target];
  const taken = new Set([optionText(item.kind, target)]);
  for (const other of shuffle(pool, random)) {
    const label = optionText(item.kind, other);
    if (taken.has(label)) continue;
    taken.add(label);
    options.push(other);
    if (options.length === 4) break;
  }
  return { ...item, target, options: shuffle(options, random) };
}

export function newRound(
  countries: Country[],
  mode: Mode,
  settings: Settings = defaults,
  { random = Math.random, exclude }: { random?: Random; exclude?: ReadonlySet<string> } = {},
): Round {
  const scoped = countriesInScope(countries, settings);
  // Keep the full scope for distractors, even with one country left to capture.
  const allowed = (c: Country) => !exclude?.has(c.code);
  const targets = exclude ? scoped.filter(allowed) : scoped;
  const length = Math.min(roundLength, targets.length);
  const sequence: Kind[] =
    mode === "mixed"
      ? [...shuffle(kinds, random), ...shuffle(kinds, random)].slice(0, length)
      : Array<Kind>(length).fill(mode);
  const metricOrder = shuffle(metrics, random);
  const comparisonOrder =
    settings.difficulty === "전체" ? shuffle(levels, random) : [settings.difficulty];
  let comparisonIndex = 0;
  let metricIndex = 0;
  const pools = new Map<string, ReturnType<typeof poolFor>>();
  const questions: Question[] = [];
  const used = new Set<string>();
  // Deal constrained types first. Oceania has only three large map targets,
  // and those should not all be consumed by the other types in mixed mode.
  const slots = sequence
    .map((kind) => {
      const metric =
        mode === "mixed" && (kind === "compare" || kind === "estimate" || kind === "rank")
          ? metricOrder[metricIndex++ % metricOrder.length]
          : settings.metric;
      const item = topic(kind, metric);
      const key = kind + metric;
      if (!pools.has(key)) {
        const pool = poolFor(scoped, item);
        if (exclude) pool.targets = pool.targets.filter(allowed);
        pools.set(key, pool);
      }
      return { item, ...pools.get(key)! };
    })
    .sort((a, b) => a.targets.length - b.targets.length);
  for (const slot of slots) {
    let { item, pool } = slot;
    let available = slot.targets.filter((c) => !used.has(c.code));
    if (!available.length) {
      if (mode !== "mixed") continue;
      // A narrow filter may exhaust the same restricted pool twice.
      pool = scoped;
      available = targets.filter((c) => !used.has(c.code));
      item = topic(scoped.length > 1 ? "flag" : "estimate", settings.metric);
    }
    const question =
      item.kind === "compare"
        ? comparison(
            pool,
            available,
            item.metric,
            comparisonOrder[comparisonIndex++ % comparisonOrder.length],
            random,
          )
        : makeQuestion(
            countries,
            pool,
            item,
            available[Math.floor(random() * available.length)],
            random,
          );
    used.add(question.target.code);
    questions.push(question);
  }
  const { continent, difficulty, metric } = settings;
  return {
    continent,
    difficulty,
    metric,
    mode,
    questions: shuffle(questions, random),
    index: 0,
    answers: [],
  };
}

export function retryMistakes(round: Round): Round {
  const missed = round.answers.filter((a) => !a.correct).map((a) => a.question);
  const questions = shuffle(missed, Math.random).map((q) =>
    q.kind === "rank"
      ? { ...q, ranks: shuffle(q.ranks, Math.random) }
      : { ...q, options: shuffle(q.options, Math.random) },
  );
  return { ...round, challenge: undefined, questions, index: 0, answers: [] };
}
