import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronUp, ChevronDown, Crosshair, Swords, X } from "lucide-react";
import { dateLabel, interval, referenceFor, stepYear } from "../data/history";
import { sidesAt, sitesAt, type War, type WarSite } from "../data/war";
import type { Travel } from "./useReader";
import { Links } from "./Entry";
import type { Catalog, Country } from "../data/catalog";
import { Bibliography } from "./Bibliography";

// Link a named side only to entries that actually exist in the chosen
// year's catalog. Groups such as UN forces have no single equivalent.
const relatedNames: Record<string, string[]> = {
  "도요토미 정권의 일본군": ["도요토미 정권"],
  "그리스 도시 국가 연합": ["그리스 도시 국가"],
  "카르타고와 동맹국": ["카르타고"],
  "로마 공화국과 동맹국": ["로마 공화국"],
  "잉글랜드 왕실과 동맹 세력": ["잉글랜드", "플랜태저넷 왕조 잉글랜드"],
  "프랑스 왕실과 동맹 세력": ["프랑스 왕국", "프랑스"],
  "프랑스와 동맹국": ["프랑스 통령 정부", "프랑스 제1제국", "제정과 왕정복고기 프랑스"],
  "영국 등 대프랑스 동맹": ["영국"],
  "미국 전투부대": ["미국"],
  "한국 등 파병국": ["대한민국"],
  중국인민지원군: ["중화인민공화국"],
  "에티오피아 제국": ["에티오피아"],
  일본: ["일본 제국"],
  중국: ["중화민국", "중화인민공화국"],
  독일: ["나치 독일", "독일 제국"],
  "오스트리아 헝가리": ["오스트리아 헝가리 제국"],
  러시아: ["러시아 제국"],
  이탈리아: ["이탈리아 왕국"],
  "파티마 왕조": ["파티마 칼리프국"],
};
interface Props {
  catalog: Catalog;
  choose: (country: Country) => void;
  war: War;
  year: number;
  site?: WarSite;
  chooseWar: (war: War, site?: WarSite) => void;
  clear: () => void;
  travel: Travel;
  browse: () => void;
}
export default function ConflictPanel({
  catalog,
  choose,
  war,
  year,
  site,
  chooseWar,
  clear,
  travel,
  browse,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const down = useRef<number | undefined>(undefined);
  const [sideA, sideB] = sidesAt(war, year);
  const sites = sitesAt(war, year);
  const background = referenceFor(year);
  const names = [sideA, sideB]
    .flatMap((side) => side.split(/ *· */))
    .flatMap((n) => [n, ...(relatedNames[n] ?? [])]);
  const countries = catalog.countries.filter((c) => names.includes(c.name));
  const next = (by: number) => travel(stepYear(year, by), { war: war.id });
  const select = (point: WarSite) => {
    setExpanded(false);
    ref.current?.scrollTo(0, 0);
    chooseWar(war, point);
  };
  return (
    <aside
      ref={ref}
      className={"entry war-entry" + (expanded ? " expanded" : "")}
      aria-label={war.title + " 전쟁 정보"}
    >
      <div
        className="entry-top"
        onTouchStart={(e) => (down.current = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          if (down.current === undefined) return;
          const dy = e.changedTouches[0].clientY - down.current;
          if (Math.abs(dy) > 28) setExpanded(dy < 0);
          down.current = undefined;
        }}
      >
        <button
          className="handle"
          aria-label={expanded ? "전쟁 정보 접기" : "전쟁 정보 펼치기"}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <i />
        </button>
        <div className="entry-actions">
          <button aria-label="전쟁 정보 닫기" onClick={clear}>
            <X size={20} />
          </button>
        </div>
        <div className="war-headline">
          <span>
            <Swords size={17} />
            {interval(war.from, war.to)}
          </span>
          <h1 className={war.title.length > 13 ? "long" : ""}>{war.title}</h1>
        </div>
      </div>
      <div className="peek">
        <div title={sideA + " ↔ " + sideB}>
          <span>
            {sideA.split(" · ")[0]} ↔ {sideB.split(" · ")[0]}
          </span>
        </div>
        <button onClick={() => setExpanded(!expanded)}>
          {expanded ? "간단히 보기" : "전쟁 정보 보기"}
          {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>
      <div className="entry-body">
        <div className="chapter">
          <div className="war-step">
            <button aria-label="전쟁 중 이전 해" disabled={year === war.from} onClick={() => next(-1)}>
              <ArrowLeft size={16} />
            </button>
            <b>{dateLabel(year)} 주요 교전 세력</b>
            <button aria-label="전쟁 중 다음 해" disabled={year === war.to} onClick={() => next(1)}>
              <ArrowRight size={16} />
            </button>
          </div>
          <div className="belligerents">
            <span>{sideA}</span>
            <Swords size={18} />
            <span>{sideB}</span>
          </div>
          <section className="theatres">
            <h2>{dateLabel(year)} 주요 전장</h2>
            <div>
              {site && (
                <button
                  onClick={() => {
                    setExpanded(false);
                    ref.current?.scrollTo(0, 0);
                    chooseWar(war);
                  }}
                >
                  전장 전체
                </button>
              )}
              {sites.map((s) => (
                <button key={s.label} aria-pressed={site?.label === s.label} onClick={() => select(s)}>
                  <Crosshair size={15} />
                  {s.label}
                </button>
              ))}
            </div>
          </section>
          <p className="intro">{war.body}</p>
          <p className="fine">
            연도별 주요 교전 세력과 전쟁 관련 장소를 골라 표시했습니다. 한 해 안의 참전·휴전 시점에는
            차이가 있습니다. 표식은 전선이나 점령 범위를 나타내지 않습니다.
          </p>
          <p className="fine">
            배경은 {dateLabel(background.year)}{" "}
            {background.year === background.sourceYear ? "복원도" : "재구성 지도"}입니다.
          </p>
          {countries.length > 0 && (
            <Links title="관련 국가 정보" countries={countries} choose={choose} />
          )}
          <Bibliography ids={war.sources} />
          <button className="show-past" onClick={browse}>
            <Swords size={16} />
            다른 전쟁 찾아보기
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
