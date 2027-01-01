import { useEffect, useRef, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import {
  civilYear,
  dateLabel,
  eras,
  firstYear,
  interval,
  lastYear,
  ordinal,
  referenceFor,
  validYear,
} from "../data/history";
import { borderYears, comparisons, coverage } from "../data/border-time";
import { normalize } from "../data/catalog";
import changesIndex from "../../scripts/history/border-terms.json";
import { activeWars, sidesAt, wars, type War } from "../data/chronicle";
import { warResults } from "../data/war-search";
import { getPlaces, type PlaceIndex } from "../data/guide";
import type { Catalog } from "../data/catalog";
import type { Travel } from "./useReader";
import "./epochs.css";

const sides: Record<string, string[]> = changesIndex;
const groups = [
  ["고대 문명", -501],
  ["고대 국가와 제국", 499],
  ["중세 세계", 1499],
  ["근세와 근대", 1899],
  ["20세기 이후", Infinity],
] as const;
const tabs = ["시대별 지도", "국경 변화", "지역별 옛 나라", "주요 전쟁"] as const;
export type EpochTab = (typeof tabs)[number];

function Changes({ year, pick, catalog }: { year?: number; pick: Travel; catalog: Catalog }) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const term = normalize(query);
  const list = comparisons.filter((c) => {
    if (area && c.area !== area) return false;
    if (!term) return true;
    const [from, to, id] = sides[c.id];
    const current = catalog.byCode.get(id);
    return [
      dateLabel(c.year),
      c.title,
      c.area,
      c.place,
      from,
      to,
      current?.name,
      current?.english,
      ...(current?.aliases ?? []),
      ...(id === "KOR" || id === "PRK" ? ["한국", "한반도"] : []),
    ].some((word) => word && normalize(word).includes(term));
  });
  const nearest = year
    ? list.toSorted((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year)).slice(0, 3)
    : [];
  const item = (event: (typeof comparisons)[number]) => (
    <button key={event.id} onClick={() => pick(event.year, { compare: event.id })}>
      <time>{dateLabel(event.year)}</time>
      <span>
        <b>{event.title}</b>
        <small>
          {event.area} · {sides[event.id][0]} → {sides[event.id][1]}
        </small>
      </span>
      <ChevronRight size={17} />
    </button>
  );
  return (
    <div className="war-list borders-list">
      <p>
        사건을 고른 뒤 두 연도를 번갈아 눌러 보세요. 같은 지점의 영토와 통치 세력을 표시합니다. 전시
        점령지는 대략적인 범위입니다.
      </p>
      <div className="filter-border">
        <div className="war-search">
          <Search size={16} />
          <input
            type="search"
            value={query}
            placeholder="나라, 사건, 연도 검색"
            aria-label="국경 변화 검색"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="국경 변화 지역" value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">모든 지역</option>
          {Array.from(new Set(comparisons.map((c) => c.area))).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {nearest.length > 0 && !query && (
        <>
          <h3>선택한 해와 가까운 사건</h3>
          {nearest.map(item)}
        </>
      )}
      <h3>
        {term ? "검색 결과" : "연대순"}
        <small>{list.length}건</small>
      </h3>
      {list.map(item)}
      {!list.length && <p>검색 결과가 없습니다.</p>}
    </div>
  );
}
function ByPlace({
  catalog,
  year,
  place,
  pick,
}: {
  catalog: Catalog;
  year?: number;
  place?: string;
  pick: Travel;
}) {
  const [code, setCode] = useState(place ?? "KOR");
  const [index, setIndex] = useState<PlaceIndex>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    getPlaces()
      .then((data) => {
        if (live) setIndex(data);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, []);
  const entries = index?.[code];
  const byName = new Map<string, [number, string][]>();
  for (const [at, id, name] of entries ?? []) {
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name)!.push([at, id]);
  }
  return (
    <div className="past-regions">
      <label>
        현재 국가·지역
        <select value={code} onChange={(e) => setCode(e.target.value)}>
          {catalog.countries
            .toSorted((a, b) => a.name.localeCompare(b.name, "ko"))
            .map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
        </select>
      </label>
      <p>
        현재 위치와 관련된 옛 나라·문화권입니다. 한 지역에 여러 나라가 있던 해도 있습니다. 국가 간
        계승은 각 항목의 ‘역사의 흐름’에서 확인하세요.
      </p>
      {entries?.length ? (
        <section className="past-groups">
          {[...byName].map(([name, dates]) => (
            <div key={name}>
              <h3>{name}</h3>
              <div>
                {dates.map(([y, id]) => (
                  <button
                    key={y}
                    aria-pressed={year === y}
                    onClick={() => pick(y, { code: id, place: code })}
                  >
                    {dateLabel(y)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : (
        <p role="status">
          {failed
            ? "옛 나라 목록을 불러오지 못했습니다."
            : index
              ? "이 기준점을 포함하는 역사 지도가 없습니다. 가까운 지역을 선택해 보세요."
              : "목록을 불러오는 중"}
        </p>
      )}
    </div>
  );
}
function WarIndex({ year, pick }: { year?: number; pick: Travel }) {
  const [query, setQuery] = useState("");
  const active = year && !query.trim() ? activeWars(year) : [];
  const term = query.trim();
  const list = warResults(wars, query, year).filter(({ war }) => !active.includes(war));
  function entry(war: War, at: number, site?: string) {
    const [a, b] = sidesAt(war, at);
    return (
      <button type="button" key={war.id} onClick={() => pick(at, { war: war.id, site })}>
        <time>{site ? dateLabel(at) : interval(war.from, war.to)}</time>
        <span>
          <b>
            {site ? site + " · " : ""}
            {war.title}
          </b>
          <small>
            {a} ↔ {b}
          </small>
        </span>
        <ChevronRight size={17} />
      </button>
    );
  }
  return (
    <div className="war-list">
      <div className="war-search">
        <Search size={16} />
        <input
          type="search"
          value={query}
          placeholder="전쟁, 참전 세력, 장소, 연도 검색"
          aria-label="전쟁 검색"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {year && active.length > 0 && !term && (
        <>
          <h3>{dateLabel(year)} 진행 중</h3>
          {active.map((w) => entry(w, year))}
        </>
      )}
      <h3>
        {term ? "검색 결과" : "전쟁 연표"} <small>해당 연도 또는 개전 시점의 주요 세력</small>
      </h3>
      {list.map(({ war, year, site }) => entry(war, year, site))}
      {!list.length && !active.length && <p>일치하는 전쟁이 없습니다.</p>}
    </div>
  );
}
export default function EpochDialog({
  year,
  catalog,
  place,
  initial,
  close,
  change,
}: {
  year?: number;
  catalog: Catalog;
  place?: string;
  initial: EpochTab;
  close: () => void;
  change: Travel;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState<number>();
  const [tab, setTab] = useState<EpochTab>(initial);
  const [bc, setBC] = useState(!!year && year < 0);
  const [number, setNumber] = useState(year ? String(Math.abs(year)) : "");
  const chosen = Number(number) * (bc ? -1 : 1);
  const ok = validYear(chosen);
  const ref = ok ? referenceFor(chosen) : undefined;
  const selectedInterval =
    ok && chosen !== lastYear ? borderYears.findLast((y) => y <= chosen) : undefined;
  const preview = ok ? chosen : (year ?? lastYear);
  const pick: Travel = (value, options) => {
    dialog.current?.close();
    close();
    change(value, options);
  };
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="epoch-dialog"
      aria-label="역사 지도"
      onClose={close}
      onClick={(e) => {
        if (e.currentTarget === e.target) dialog.current?.close();
      }}
    >
      <article>
        <div className="epoch-title">
          <h2>역사 지도</h2>
          <button className="round" aria-label="역사 지도 닫기" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ok) pick(chosen);
          }}
        >
          <div className="date-entry">
            <select
              value={bc ? "bc" : "ad"}
              aria-label="기원전 또는 서기"
              onChange={(e) => setBC(e.target.value === "bc")}
            >
              <option value="ad">서기</option>
              <option value="bc">기원전</option>
            </select>
            <label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]+"
                required
                maxLength={4}
                aria-label="연도 직접 입력"
                placeholder="연도 입력"
                value={number}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setNumber(e.target.value.replace(/[^0-9]/g, ""))}
              />
              년
            </label>
            <button disabled={!ok} type="submit">
              이동
            </button>
            <button type="button" onClick={() => pick()}>
              현재
            </button>
          </div>
          <input
            type="range"
            className="time-slider"
            aria-label="연도 조절"
            aria-valuetext={dateLabel(preview)}
            min={firstYear}
            max={ordinal(lastYear)}
            step="1"
            value={ordinal(preview)}
            onChange={(e) => {
              const n = civilYear(Number(e.target.value));
              setBC(n < 0);
              setNumber(String(Math.abs(n)));
            }}
          />
          <div className="ends">
            <span>{dateLabel(firstYear)}</span>
            <span>{dateLabel(lastYear)}</span>
          </div>
          <div className="date-guide" aria-live="polite">
            {chosen === lastYear ? (
              "현재의 국가와 지역을 표시합니다."
            ) : ref ? (
              <>
                <b>{dateLabel(chosen)}</b> · {coverage(chosen)} 국경 자료와 해당 연도의 해설을
                표시합니다.
              </>
            ) : number ? (
              "기원전 3000년부터 올해까지 입력해 주세요. 0년은 없습니다."
            ) : (
              "연도를 입력하거나 막대를 움직인 뒤 이동을 누르세요."
            )}
          </div>
        </form>
        <div className="epoch-tabs" role="group" aria-label="역사 지도 탐색">
          {tabs.map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        {tab === "국경 변화" ? (
          <Changes year={ok ? chosen : year} pick={pick} catalog={catalog} />
        ) : tab === "지역별 옛 나라" ? (
          <ByPlace {...{ year, catalog, place, pick }} />
        ) : tab === "주요 전쟁" ? (
          <WarIndex year={ok ? chosen : year} pick={pick} />
        ) : (
          <>
            <p>
              국경선이 바뀌는 시기를 기준으로 {borderYears.length.toLocaleString("ko-KR")}개 구간을
              나눴습니다. 아래에서 대표 연도를 고르거나{" "}
              <button className="border-link" onClick={() => setTab("국경 변화")}>
                국경 변화
              </button>
              에서 주요 사건 전후를 비교해 보세요.
            </p>
            {groups.map(([title, until], i) => {
              const start = groups[i - 1]?.[1] ?? -Infinity;
              const dates = borderYears.filter((y) => y > start && y <= until);
              const all = expanded === i;
              return (
                <section key={title}>
                  <h3 className="period-head">
                    {title}
                    <button aria-expanded={all} onClick={() => setExpanded(all ? undefined : i)}>
                      {all ? "대표 연도 보기" : "전체 " + dates.length + "개 구간"}
                    </button>
                  </h3>
                  {all ? (
                    <div className="period-intervals">
                      {dates.map((date) => (
                        <button
                          key={date}
                          aria-pressed={date === selectedInterval}
                          onClick={() => pick(date)}
                        >
                          {coverage(date)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div>
                      {eras
                        .filter((e) => e.year > start && e.year <= until)
                        .map((e) => (
                          <button
                            key={e.year}
                            aria-pressed={e.year === (ref?.year ?? year)}
                            onClick={() => pick(e.year)}
                          >
                            <b>{dateLabel(e.year)}</b>
                            {e.title}
                            <small>{coverage(e.year)} 국경</small>
                          </button>
                        ))}
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}
      </article>
    </dialog>
  );
}
