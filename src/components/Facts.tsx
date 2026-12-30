import {
  Users,
  Languages,
  Coins,
  Globe2,
  LandPlot,
  Landmark,
  Mountain,
  Building2,
  MapPinned,
  Compass,
  ChartNoAxesCombined,
  Banknote,
  Wallet,
  HeartPulse,
  Baby,
  Wifi,
  TrendingUp,
  Percent,
  Waves,
  Vote,
  Scale,
  FlagTriangleRight,
  type LucideIcon,
} from "lucide-react";
import type { Country, Statistic } from "../data/catalog";

const currencyNames = new Intl.DisplayNames("ko", { type: "currency", fallback: "none" });
type Fact = [LucideIcon, string, string, Statistic?];
export const tabs = ["기본 정보", "경제·사회", "지정학 정보"] as const;
export type Tab = (typeof tabs)[number];

function number(n: number, places = 2) {
  return n.toLocaleString("ko-KR", { maximumFractionDigits: places });
}

function money(value: number) {
  // Use large Korean denominations for total GDP, retaining raw USD in the database.
  if (value >= 1e12) {
    const total = Math.round(value / 1e8);
    const remainder = total % 10000;
    return (
      number(Math.floor(total / 10000)) +
      "조" +
      (remainder ? " " + number(remainder) + "억" : "") +
      " 달러"
    );
  }
  if (value >= 1e8) return number(value / 1e8, value >= 1e10 ? 0 : 2) + "억 달러";
  return number(value / 1e4, 0) + "만 달러";
}

function stat(
  icon: LucideIcon,
  title: string,
  entry: Statistic | null,
  format?: (n: number) => string,
): Fact {
  if (!entry) return [icon, title, "자료 없음"];
  return [icon, title, format ? format(entry.value) : number(entry.value) + "%", entry];
}

function rows(c: Country, tab: Tab): Fact[] {
  const { economy: e, society: s, geography: g, government: gov } = c;
  const gdp = stat(ChartNoAxesCombined, "명목 GDP", e.gdp, money);
  if (tab === "경제·사회")
    return [
      gdp,
      stat(Wallet, "1인당 GDP", e.gdpPerCapita, (n) => number(n, 0) + " 달러"),
      stat(TrendingUp, "실질 성장률", e.growth),
      stat(Percent, "물가상승률", e.inflation),
      [
        Coins,
        "통화",
        c.currencies
          .map((code) => {
            const name = currencyNames.of(code);
            return name ? name + " (" + code + ")" : code;
          })
          .join(", ") || "해당 없음",
      ],
      stat(HeartPulse, "기대수명", s.lifeExpectancy, (n) => number(n, 1) + "세"),
      stat(Baby, "합계출산율", s.fertility, (n) => number(n, 3) + "명"),
      stat(Building2, "도시 인구 비율", s.urbanPopulation),
      stat(Wifi, "인터넷 이용률", s.internetUsers),
    ];
  if (tab === "지정학 정보")
    return [
      [Landmark, "국가 체제", gov.type],
      [Vote, "의회 구성", gov.legislature ?? "자료 없음"],
      [
        FlagTriangleRight,
        "유엔 지위",
        c.unMember ? "회원국" : ["VAT", "PSE"].includes(c.code) ? "옵서버 국가" : "별도 회원국 아님",
      ],
      [MapPinned, "권역", c.subregion],
      [Mountain, "지리적 특성", c.landlocked ? "내륙" : "해안선 보유"],
      [Waves, "해안선 길이", g.coastlineKm !== null ? number(g.coastlineKm) + " km" : "자료 없음"],
      [Compass, "평균 고도", g.meanElevationM !== null ? number(g.meanElevationM) + " m" : "자료 없음"],
      [
        Scale,
        "인구 밀도",
        c.population ? number(c.population.value / c.areaKm2) + "명/km²" : "자료 없음",
      ],
    ];
  return [
    [Landmark, "수도", c.capitals.map((city) => city.ko).join(", ") || "해당 없음"],
    [Globe2, "지역", c.region + " · " + c.subregion],
    stat(Users, "인구", c.population, (n) => number(n) + "명"),
    [LandPlot, "면적", c.areaKm2.toLocaleString("ko-KR") + " km²"],
    gdp,
    [Languages, "언어", c.languages.join(", ") || "해당 없음"],
  ];
}

export function Facts({ country, tab, sources }: { country: Country; tab: Tab; sources: () => void }) {
  return (
    <>
      <dl>
        {rows(country, tab).map(([Icon, key, value, metric]) => (
          <div className="fact" key={key}>
            <dt>
              <Icon />
              {key}
            </dt>
            <dd>
              {metric && (
                <button
                  className="year"
                  title={metric.source + " · " + metric.year + "년"}
                  aria-label={key + " " + metric.year + "년 출처"}
                  onClick={sources}
                >
                  {metric.year}년
                </button>
              )}
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {tab !== "기본 정보" && (
        <button className="detail-note" onClick={sources}>
          <Banknote size={15} />
          {tab === "경제·사회"
            ? "미국 달러 기준 · 통계 출처"
            : "국가 체제 분류 · " + country.government.asOf.replace("-", ".")}
        </button>
      )}
    </>
  );
}
