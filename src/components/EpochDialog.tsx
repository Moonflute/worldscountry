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
import { activeWars, sidesAt, wars, type War } from "../data/chronicle";
import { warResults } from "../data/war-search";
import { getPlaces, type PlaceIndex } from "../data/guide";
import type { Catalog } from "../data/catalog";
import type { Travel } from "./useReader";
import "./epochs.css";

const groups = [
  ["고대 문명", -501],
  ["고대 국가와 제국", 499],
  ["중세 세계", 1499],
  ["근세와 근대", 1899],
  ["20세기 이후", Infinity],
] as const;
const tabs = ["시대별 지도", "지역별 옛 나라", "주요 전쟁"] as const;
export type EpochTab = (typeof tabs)[number];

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
  const [tab, setTab] = useState<EpochTab>(initial);
  const [bc, setBC] = useState(!!year && year < 0);
  const [number, setNumber] = useState(year ? String(Math.abs(year)) : "");
  const chosen = Number(number) * (bc ? -1 : 1);
  const ok = validYear(chosen);
  const ref = ok ? referenceFor(chosen) : undefined;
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
                <b>{dateLabel(chosen)}</b> · {dateLabel(ref.year)}{" "}
                {ref.year === ref.sourceYear ? "복원도" : "재구성 지도"}에 지역별 변화를 반영합니다.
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
        {tab === "지역별 옛 나라" ? (
          <ByPlace {...{ year, catalog, place, pick }} />
        ) : tab === "주요 전쟁" ? (
          <WarIndex year={ok ? chosen : year} pick={pick} />
        ) : (
          <>
            <p>
              각 지도의 적용 기간입니다. 지역별 국명과 사건은 선택한 해에 맞춰 표시하며, 경계는 기준
              연도의 추정 범위입니다.
            </p>
            {groups.map(([title, until], i) => (
              <section key={title}>
                <h3>{title}</h3>
                <div>
                  {eras
                    .filter((e) => e.year > (groups[i - 1]?.[1] ?? -Infinity) && e.year <= until)
                    .map((e) => (
                      <button
                        key={e.year}
                        aria-pressed={e.year === (ref?.year ?? year)}
                        onClick={() => pick(e.year)}
                      >
                        <b>{dateLabel(e.year)}</b>
                        {e.title}
                        <small>
                          {interval(e.from, e.to)}
                          {e.sourceYear !== e.year && " · 재구성"}
                        </small>
                      </button>
                    ))}
                </div>
              </section>
            ))}
          </>
        )}
      </article>
    </dialog>
  );
}
