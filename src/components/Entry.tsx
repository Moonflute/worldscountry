import { Bookmark, X, ChevronUp, ChevronDown, ChevronRight } from "lucide-react";
import { useState, useRef, useMemo, type ReactNode } from "react";
import type { Country } from "../data/catalog";
import type { Borders } from "../data/load";
import { silhouette } from "../quiz/silhouette";
import photos from "../data/photos.json";
import { yearDisplay } from "../data/history";
import { Flag } from "./Flag";
import { Passport } from "./Passport";

export interface EntryProps {
  country: Country;
  borders: Borders;
  clear: () => void;
  saved?: boolean;
  toggle?: () => void;
  children: ReactNode;
  compact?: ReactNode;
}
export function Entry({ country: c, borders, clear, saved, toggle, compact, children }: EntryProps) {
  const [flagOpen, setFlagOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const expand = (value: boolean) => {
    if (!value) panel.current?.scrollTo(0, 0);
    setExpanded(value);
  };
  const start = useRef<number | undefined>(undefined);
  const photo = Object.hasOwn(photos, c.code);
  const path = useMemo(
    () => (photo || c.period?.unmapped ? null : silhouette(borders, c)),
    [c, borders, photo],
  );
  const title = c.name.length > 12 ? "long" : c.name.length > 7 ? "medium" : "";
  return (
    <aside
      ref={panel}
      className={"entry" + (expanded ? " expanded" : "")}
      aria-label={c.name + " 국가 정보"}
    >
      <div
        className={"entry-top " + (photo ? "photograph" : "outline")}
        onTouchStart={(e) => (start.current = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          if (start.current == null) return;
          const dy = e.changedTouches[0].clientY - start.current;
          if (Math.abs(dy) > 28) expand(dy < 0);
          start.current = undefined;
        }}
      >
        <button
          className="handle"
          aria-expanded={expanded}
          aria-label={expanded ? "국가 정보 접기" : "국가 정보 펼치기"}
          onClick={() => expand(!expanded)}
        >
          <i />
        </button>
        {photo ? (
          <img alt="" className="scenery" src={"./photos/" + c.code + ".webp"} />
        ) : (
          <svg className="engraving" viewBox="0 0 312 176" aria-hidden>
            <path d={path || ""} fillRule="evenodd" />
          </svg>
        )}
        <div className="entry-actions">
          {toggle && (
            <button
              aria-label={saved ? "저장 취소" : "국가 저장"}
              title={saved ? "저장 취소" : "국가 저장"}
              aria-pressed={saved}
              onClick={toggle}
            >
              <Bookmark size={19} fill={saved ? "currentColor" : "none"} />
            </button>
          )}
          <button aria-label="국가 정보 닫기" onClick={clear}>
            <X size={20} />
          </button>
        </div>
        <div className="heading-block">
          {c.period ? (
            <span className={"period-year" + (c.period.year < 0 ? " ancient" : "")}>
              {yearDisplay(c.period.year)}
            </span>
          ) : (
            <button
              className="national-flag"
              aria-label={c.name + " 국기와 국가 코드 보기"}
              onClick={() => setFlagOpen(true)}
            >
              <Flag country={c} />
            </button>
          )}
          <div className={title}>
            <h1>{c.name}</h1>
            <div className="latin-name">
              {c.english}
              {!c.period && <span>{c.code}</span>}
            </div>
          </div>
        </div>
      </div>
      <div className="peek">
        {compact}
        <button onClick={() => expand(!expanded)}>
          {expanded ? "간단히 보기" : c.period ? "옛 나라 정보 보기" : "상세 정보 보기"}
          {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>
      <div className="entry-body">{children}</div>
      {flagOpen && <Passport country={c} close={() => setFlagOpen(false)} />}
    </aside>
  );
}

export function Links({
  title,
  countries,
  choose,
}: {
  title: string;
  countries: Country[];
  choose: (c: Country) => void;
}) {
  return (
    <section className="related">
      <h2>
        {title} <span>{countries.length}</span>
      </h2>
      {countries.length ? (
        <div>
          {countries.map((n) => (
            <button key={n.code} onClick={() => choose(n)}>
              {!n.period && <Flag country={n} />}
              {n.name}
              <ChevronRight size={14} />
            </button>
          ))}
        </div>
      ) : (
        <p className="fine">육상으로 접하는 국가가 없습니다.</p>
      )}
    </section>
  );
}
