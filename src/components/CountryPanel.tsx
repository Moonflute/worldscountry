import { useState, useMemo } from "react";
import { Globe2, MapPin, History, ChevronRight } from "lucide-react";
import { Facts, tabs, type Tab } from "./Facts";
import { Connections } from "./Connections";
import { Entry, Links } from "./Entry";
import { Trends } from "./Trends";
import { groups } from "../data/organizations";
import { metricYear, metricValue, metricNames, worldRank } from "../data/rankings";
import { short } from "../data/indicators";
import { number } from "../data/format";
import type { Catalog, Country } from "../data/catalog";
import type { Borders } from "../data/load";

interface PanelProps {
  country: Country;
  neighbors: Country[];
  catalog: Catalog;
  borders: Borders;
  choose: (c: Country) => void;
  clear: () => void;
  saved: boolean;
  toggle: () => void;
  showSources: () => void;
  showRanks: boolean;
  showPast: () => void;
  changeRanks: (checked: boolean) => void;
}
function Figures({
  country: c,
  catalog,
  showSources,
  showRanks,
}: Pick<PanelProps, "country" | "catalog" | "showSources" | "showRanks">) {
  const stats = useMemo(
    () =>
      (["population", "area", "gdp"] as const).map((metric) => {
        const year = metricYear(c, metric);
        const value = metricValue(c, metric, year);
        const ranking = showRanks ? worldRank(catalog.countries, c, metric) : undefined;
        return {
          title: metricNames[metric],
          year,
          value: Number.isFinite(value) ? value : null,
          unit: { population: "명", area: "km²", gdp: "달러" }[metric],
          ...ranking,
        };
      }),
    [catalog, c, showRanks],
  );
  return (
    <div className="figures">
      {stats.map((s) => (
        <button
          key={s.title}
          onClick={showSources}
          title={
            s.value == null
              ? "자료 없음"
              : (s.year ? s.year + "년 · " : "") +
                number(s.value, 0) +
                s.unit +
                (s.rank ? " · 자료가 있는 유엔 회원국 " + s.count + "개국 중 " + s.rank + "위" : "")
          }
        >
          <span>{s.title}</span>
          <strong>
            {s.value == null
              ? "—"
              : s.unit === "km²" && s.value < 1e6
                ? number(s.value)
                : short(s.value)}
            {s.value != null && <small> {s.unit}</small>}
          </strong>
          <span>
            {s.rank
              ? (s.year ? s.year + " · " : "세계 ") + s.rank + "위"
              : s.year
                ? s.year + "년"
                : showRanks && !c.unMember
                  ? "순위 제외"
                  : null}
          </span>
        </button>
      ))}
    </div>
  );
}

export function CountryPanel({
  country: c,
  neighbors,
  catalog,
  choose,
  showSources,
  showRanks,
  changeRanks,
  showPast,
  ...rest
}: PanelProps) {
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const orgs = groups(c.code);
  return (
    <Entry
      country={c}
      {...rest}
      compact={
        <div>
          <MapPin size={14} />
          {c.capitals[0]?.ko ?? "수도 없음"}
          <Globe2 size={14} />
          {c.subregion}
        </div>
      }
    >
      <div className="figure-heading">
        <h2>주요 지표</h2>
        <label>
          <input
            type="checkbox"
            checked={showRanks}
            onChange={(e) => changeRanks(e.currentTarget.checked)}
          />
          세계 순위 표시
        </label>
      </div>
      <Figures country={c} catalog={catalog} showSources={showSources} showRanks={showRanks} />
      <div className="sections" role="group" aria-label="국가 정보 분류">
        {tabs.map((name) => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="chapter" key={tab}>
        {tab === "기본 정보" && <p className="intro">{c.profile}</p>}
        {tab === "기본 정보" && (
          <button className="show-past" onClick={showPast} aria-haspopup="dialog">
            <History size={17} />이 지역의 옛 나라 보기
            <ChevronRight size={16} />
          </button>
        )}
        {tab === "경제·사회" && <Trends country={c} defaultMetric="income" />}
        <Facts country={c} tab={tab} sources={showSources} />
        {tab === "지정학 정보" && orgs.length > 0 && (
          <section className="orgs">
            <h2>주요 국제 기구·협의체</h2>
            <p>{orgs.join(" · ")}</p>
          </section>
        )}
        {tab !== "경제·사회" && <Links title="접경 국가" countries={neighbors} choose={choose} />}
        {tab !== "경제·사회" && <Connections code={c.code} />}
        {tab === "기본 정보" && <Trends country={c} />}
        <button className="evidence" onClick={showSources}>
          자료 출처 및 기준 연도
        </button>
      </div>
    </Entry>
  );
}
