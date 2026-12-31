import type { Country } from "./catalog.ts";
import { number } from "./format.ts";

export const indicators = {
  population: {
    title: "인구",
    unit: "명",
    breaks: [1e6, 1e7, 5e7, 1e8, 5e8],
    value: (c: Country) => c.population,
  },
  income: {
    title: "1인당 GDP",
    unit: "달러",
    breaks: [1000, 5000, 15000, 30000, 60000],
    value: (c: Country) => c.economy.gdpPerCapita,
  },
  gdp: {
    title: "명목 GDP",
    unit: "달러",
    breaks: [1e10, 5e10, 2e11, 1e12, 5e12],
    value: (c: Country) => c.economy.gdp,
  },
  life: {
    title: "기대수명",
    unit: "세",
    breaks: [60, 65, 70, 75, 80],
    value: (c: Country) => c.society.lifeExpectancy,
  },
  birth: {
    title: "합계출산율",
    unit: "명",
    breaks: [1.2, 1.7, 2.1, 3, 5],
    value: (c: Country) => c.society.fertility,
  },
  urban: {
    title: "도시 인구 비율",
    unit: "%",
    breaks: [25, 40, 60, 75, 90],
    value: (c: Country) => c.society.urbanPopulation,
  },
};
export type Indicator = keyof typeof indicators;
export const metrics = Object.keys(indicators) as Indicator[];

export function short(n: number) {
  if (n >= 1e12) return number(n / 1e12, 2) + "조";
  if (n >= 1e8) return number(n / 1e8, 2) + "억";
  if (n >= 1e4) return number(n / 1e4, n >= 1e7 ? 0 : 2) + "만";
  return number(n);
}
export const colors = ["#edf3da", "#c5e1c3", "#83c7b1", "#439e9d", "#226780", "#153458"];
export const noValue = "#c9cecf";
export function paint(countries: Country[], metric: Indicator, year = 2024) {
  const indicator = indicators[metric];
  const fills = new Map<string, string>();
  for (const country of countries) {
    const stat = indicator.value(country);
    fills.set(
      country.code,
      !stat || stat.year !== year
        ? noValue
        : colors[indicator.breaks.filter((b) => stat.value >= b).length],
    );
  }
  return fills;
}

export const pastels = [
  "#cec4a4",
  "#a7bcbc",
  "#dec6a0",
  "#c1caa8",
  "#b2c6cf",
  "#d5b7aa",
  "#c9c3cc",
  "#e2d7b9",
  "#abbdac",
];
export function historicalColors(countries: Country[]) {
  const fills = new Map<string, string>();
  for (const c of countries) {
    const name = c.period?.subject || c.name;
    let key = 0;
    for (const ch of name) key = (key * 31 + ch.charCodeAt(0)) % 997;
    fills.set(c.code, pastels[key % pastels.length]);
  }
  return fills;
}
