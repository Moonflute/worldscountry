import groups from "./quiz-groups.json" with { type: "json" };

export const levels = ["하", "중", "상"] as const;
export type Difficulty = (typeof levels)[number];
export const descriptions = { 하: "친숙한 나라", 중: "조금 낯선 나라", 상: "생소한 나라" };

// The group is editorial. Never infer it from a country's wealth or size.
export function difficultyOf(code: string) {
  return levels.find((level) => Object.hasOwn(groups[level], code));
}
