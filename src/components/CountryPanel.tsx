import { useState, useMemo } from "react";
import { Globe2, MapPin } from "lucide-react";
import { Facts, tabs, type Tab } from "./Facts";
import { Connections } from "./Connections";
import { Entry, Links } from "./Entry";
import { Trends } from "./Trends";
import { groups } from "../data/organizations";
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
}
function Figures({ c, catalog, show }: { c: Country; catalog: Catalog; show: () => void }) {
  const stats = useMemo(() => {
    const rows = [
      {
        title: "인구",
        value: c.population?.value,
        year: c.population?.year,
        unit: "명",
        read: (n: Country) => (n.population?.year === c.population?.year ? n.population?.value : null),
      },
      {
        title: "면적",
        value: c.areaKm2,
        unit: "km²",
        year: undefined,
        read: (n: Country) => n.areaKm2,
      },
      {
        title: "명목 GDP",
        value: c.economy.gdp?.value,
        year: c.economy.gdp?.year,
        unit: "달러",
        read: (n: Country) =>
          n.economy.gdp?.year === c.economy.gdp?.year ? n.economy.gdp?.value : null,
      },
    ];
    return rows.map((r) => {
      const values = catalog.countries
        .filter((n) => n.unMember)
        .map(r.read)
        .filter((n): n is number => n != null);
      const v = r.value;
      return {
        ...r,
        rank: c.unMember && v != null ? 1 + values.filter((n) => n > v).length : 0,
        count: values.length,
      };
    });
  }, [catalog, c]);
  return (
    <div className="figures">
      {stats.map((s) => (
        <button
          key={s.title}
          onClick={show}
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
                : "순위 제외"}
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
      <Figures c={c} catalog={catalog} show={showSources} />
      <div className="sections" role="group" aria-label="국가 정보 분류">
        {tabs.map((name) => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="chapter" key={tab}>
        {tab === "기본 정보" && <p className="intro">{c.profile}</p>}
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
