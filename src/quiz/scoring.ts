import type { Guess, Round } from "./game.ts";
import { metricValue, validEstimate, withinTolerance } from "./metrics.ts";

export function answer(round: Round, guess: Guess): Round {
  const question = round.questions[round.index];
  if (!question || round.answers[round.index]) return round;
  const choice = typeof guess === "number" ? null : guess;
  const estimate = typeof guess === "number" ? guess : null;
  let correct = false;
  if (question.kind === "rank") {
    if (choice || (estimate !== null && !question.ranks.includes(estimate))) return round;
    correct = estimate === question.rank;
  } else if (question.kind === "estimate") {
    if (choice) return round;
    if (estimate !== null) {
      if (!validEstimate(estimate, question.metric)) return round;
      correct = withinTolerance(
        estimate,
        metricValue(question.target, question.metric),
        question.difficulty,
      );
    }
  } else {
    if (estimate !== null) return round;
    if (choice && question.kind !== "map" && !question.options.includes(choice)) return round;
    correct = choice?.code === question.target.code;
  }
  const result = { question, choice, estimate, correct };
  let challenge = round.challenge;
  if (challenge?.kind === "survival") {
    challenge = {
      ...challenge,
      lives: challenge.lives - Number(!correct),
      score: challenge.score + Number(correct),
    };
  }
  return { ...round, challenge, answers: [...round.answers, result] };
}

export function advance(round: Round): Round {
  if (!round.answers[round.index]) return round;
  const lost = round.challenge?.kind === "survival" && !round.challenge.lives;
  return { ...round, index: lost ? round.questions.length : round.index + 1 };
}
