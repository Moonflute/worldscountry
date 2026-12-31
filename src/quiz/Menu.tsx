import { useState, useEffect } from "react";
import {
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  Earth,
  Flag,
  FlagTriangleRight,
  Heart,
  Landmark,
  MapPinned,
  Medal,
  Scan,
  Shuffle,
  Target,
  Trophy,
} from "lucide-react";
import type { Country } from "../data/catalog";
import { descriptions, levels, difficultyOf } from "../data/difficulty";
import {
  continents,
  countriesInScope,
  questionCount,
  roundLength,
  titles,
  type Mode,
  type Settings,
} from "./game";
import { koreaDay, dayLabel, maxLives } from "./challenges";
import { metrics, metricNames, tolerances } from "./metrics";

const filters = ["전체", ...levels] as const;
const modes = [
  ["flag", Flag],
  ["capital", Landmark],
  ["shape", Scan],
  ["map", MapPinned],
] as const;
interface Props {
  countries: Country[];
  settings: Settings;
  change: (s: Settings) => void;
  start: (mode: Mode | "survival" | "daily" | "conquest") => void;
  captured: number;
  total: number;
}
function Groups({ members, close }: { members: Country[]; close: () => void }) {
  return (
    <>
      <div className="group-list" role="region" tabIndex={0} aria-label="난이도별 출제 국가">
        {levels.map((level) => {
          const names = members
            .filter((country) => difficultyOf(country.code) === level)
            .map((c) => c.name);
          if (!names.length) return null;
          return (
            <section key={level}>
              <h3>
                <b>{level}</b>
                {descriptions[level]}
                <small>{names.length}개국</small>
              </h3>
              <p>{names.join(", ")}</p>
            </section>
          );
        })}
      </div>
      <button className="quiz-cta" onClick={close}>
        퀴즈 고르기
      </button>
    </>
  );
}

function Daily({ start }: { start: () => void }) {
  const [day, setDay] = useState(() => koreaDay());
  useEffect(() => {
    const refresh = () => setDay(koreaDay());
    const next = Date.parse(day + "T00:00:00+09:00") + 86400000;
    const timer = window.setTimeout(refresh, Math.max(0, next - Date.now()) + 50);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [day]);
  return (
    <button className="quiz-mode mode-daily" onClick={start}>
      <CalendarDays size={22} />
      <span>
        오늘의 퀴즈
        <small>
          {dayLabel(day)} · {roundLength}문제
        </small>
      </span>
    </button>
  );
}

export function Menu({ countries, settings, change, start, captured, total }: Props) {
  const { continent, metric, difficulty } = settings;
  const [showGroups, toggleGroups] = useState(false);
  const scope = countriesInScope(countries, settings);
  const count = (mode: Mode) => questionCount(scope, mode, metric);
  const comparison = count("compare"),
    estimates = count("estimate"),
    ranks = count("rank");
  const margin = difficulty === "전체" ? tolerances.상 + "~" + tolerances.하 : tolerances[difficulty];
  const metricLabel = metric === "gdp" ? "GDP" : metricNames[metric];
  return (
    <>
      <div className="quiz-heading menu-title">
        <Trophy size={25} />
        <h2>세계 퀴즈</h2>
        <button
          className="group-count"
          aria-expanded={showGroups}
          aria-label={scope.length + "개국 난이도별 목록"}
          onClick={() => toggleGroups(!showGroups)}
        >
          <span aria-live="polite">{scope.length}개국</span>
          <ChevronDown size={15} />
        </button>
      </div>
      {!showGroups && (
        <div className="quiz-modes featured">
          <Daily start={() => start("daily")} />
          <button className="quiz-mode mode-conquest" onClick={() => start("conquest")}>
            <FlagTriangleRight size={22} />
            <span>
              정복 지도
              <small>
                {captured} / {total}개국
              </small>
            </span>
          </button>
        </div>
      )}
      <label className="quiz-scope">
        <Earth size={18} />
        출제 대륙
        <select
          aria-label="출제 대륙"
          value={continent}
          onChange={(e) =>
            change({ ...settings, continent: continents[e.currentTarget.selectedIndex] })
          }
        >
          {continents.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <ChevronDown size={17} />
      </label>
      <div className="difficulty" role="group" aria-label="난이도">
        <span>난이도</span>
        {filters.map((level) => (
          <button
            key={level}
            aria-pressed={level === difficulty}
            onClick={() => change({ ...settings, difficulty: level })}
            title={level === "전체" ? "모든 난이도" : descriptions[level]}
          >
            {level}
          </button>
        ))}
      </div>
      {showGroups ? (
        <Groups key={continent + difficulty} members={scope} close={() => toggleGroups(false)} />
      ) : (
        <>
          <div className="quiz-modes">
            {modes.map(([mode, Icon]) => {
              const n = count(mode);
              return (
                <button
                  key={mode}
                  disabled={!n}
                  className={"quiz-mode mode-" + mode}
                  onClick={() => start(mode)}
                >
                  <span className="mode-symbol">
                    <Icon size={21} />
                  </span>
                  <span>
                    {titles[mode]}
                    {n < roundLength && <small>{n}문제</small>}
                  </span>
                </button>
              );
            })}
          </div>
          <section className="metric-group" aria-label="두 나라 비교, 숫자와 순위 맞히기">
            <div className="metric-switch" role="group" aria-label="비교하거나 맞힐 항목">
              {metrics.map((m) => (
                <button
                  key={m}
                  aria-pressed={m === metric}
                  onClick={() => change({ ...settings, metric: m })}
                >
                  {m === metric && <Check size={15} />}
                  {m === "gdp" ? "GDP" : metricNames[m]}
                </button>
              ))}
            </div>
            <div className="quiz-modes">
              <button
                className="quiz-mode mode-compare"
                disabled={!comparison}
                onClick={() => start("compare")}
              >
                <ChartNoAxesColumn size={23} />
                <span>
                  두 나라 비교
                  <small>
                    {comparison < roundLength
                      ? comparison + "문제"
                      : {
                          population: "더 많은 인구",
                          gdp: "더 큰 GDP",
                          area: "더 넓은 면적",
                        }[metric]}
                  </small>
                </span>
              </button>
              <button
                className="quiz-mode mode-estimate"
                disabled={!estimates}
                onClick={() => start("estimate")}
              >
                <Target size={23} />
                <span>
                  {metricLabel} 맞히기
                  <small>
                    ±{margin}%
                    {estimates < roundLength
                      ? " · " + estimates + "문제"
                      : difficulty === "전체"
                        ? ""
                        : " 이내"}
                  </small>
                </span>
              </button>
              <button className="quiz-mode mode-rank" disabled={!ranks} onClick={() => start("rank")}>
                <Medal size={23} />
                <span>
                  {titles.rank}
                  <small>
                    {ranks < roundLength ? ranks + "문제" : "세계 " + metricLabel + " 순위"}
                  </small>
                </span>
              </button>
            </div>
          </section>
          <div className="quiz-modes play-options">
            <button className="quiz-cta" disabled={!scope.length} onClick={() => start("mixed")}>
              <Shuffle size={19} />
              <span>
                섞어서 풀기 <small className="mix-count">{count("mixed")}문제</small>
              </span>
            </button>
            <button
              className="mode-survival"
              disabled={!scope.length}
              onClick={() => start("survival")}
            >
              <Heart fill="currentColor" size={19} />
              <span>
                서바이벌<small>목숨 {maxLives}개</small>
              </span>
            </button>
          </div>
        </>
      )}
    </>
  );
}
