import { useRef, useState } from "react";
import { Bookmark, ChevronRight, X, MapPin, Globe2, ChevronUp, ChevronDown } from "lucide-react";
import { Facts, tabs, type Tab } from "./Facts";
import { Passport } from "./Passport";
import type { Country } from "../data/catalog";
import photos from "../data/photos.json";
import { Flag } from "./Flag";

interface PanelProps {
  country: Country;
  neighbors: Country[];
  choose: (c: Country) => void;
  clear: () => void;
  saved: boolean;
  toggle: () => void;
  showSources: () => void;
}

export function CountryPanel({
  country: c,
  neighbors,
  choose,
  clear,
  saved,
  toggle,
  showSources,
}: PanelProps) {
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const [flagOpen, setFlagOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const start = useRef<number | undefined>(undefined);
  const hasPhoto = Object.hasOwn(photos, c.code);
  const cover = hasPhoto ? "./photos/" + c.code + ".webp" : "./terrain/world.webp";
  const position = hasPhoto
    ? "center"
    : ((c.center[0] + 180) / 360) * 100 + "% " + ((90 - c.center[1]) / 180) * 100 + "%";

  return (
    <aside
      className={"country-panel" + (expanded ? " expanded" : "")}
      aria-label={c.name + " 국가 정보"}
    >
      <div
        className="panel-top"
        onTouchStart={(e) => {
          start.current = e.touches[0].clientY;
        }}
        onTouchEnd={(e) => {
          if (start.current === undefined) return;
          const dy = e.changedTouches[0].clientY - start.current;
          if (Math.abs(dy) > 25) setExpanded(dy < 0);
          start.current = undefined;
        }}
      >
        <button
          className="grip"
          aria-expanded={expanded}
          aria-label={expanded ? "국가 정보 접기" : "국가 정보 펼치기"}
          onClick={() => setExpanded(!expanded)}
        >
          <i />
        </button>
        <div
          className={"cover" + (hasPhoto ? "" : " geographic")}
          style={{ backgroundImage: "url(" + cover + ")", backgroundPosition: position }}
        ></div>
        <button className="round close" aria-label="국가 정보 닫기" onClick={clear}>
          <X size={19} />
        </button>
        <div className="identity">
          <button
            aria-label={c.name + " 국기와 국가 코드 보기"}
            title="국기와 국가 코드 보기"
            className="flag-wrap"
            onClick={() => setFlagOpen(true)}
          >
            <Flag country={c} />
          </button>
          <div className="country-name">
            <div className="title-line">
              <h1>{c.name}</h1>
              <b>{c.code}</b>
            </div>
            <span lang="en">{c.english}</span>
          </div>
          <button
            className="round save"
            title={saved ? "저장 취소" : "국가 저장"}
            aria-label={saved ? "저장 취소" : "국가 저장"}
            aria-pressed={saved}
            onClick={toggle}
          >
            <Bookmark size={21} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>
        <button
          className="mobile-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "간단히 보기" : "상세 정보 보기"}
          {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>
      <div className="quick">
        <span>
          <MapPin />
          {c.capitals.map((city) => city.ko).join(", ") || "수도 없음"}
        </span>
        <span>
          <Globe2 />
          {c.subregion}
        </span>
      </div>
      <div className="detail">
        <div className="tabs" role="group" aria-label="국가 정보 분류">
          {tabs.map((name) => (
            <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
              {name}
            </button>
          ))}
        </div>
        <Facts country={c} tab={tab} sources={showSources} />
        <section className="neighbors">
          <h2>
            접경 국가 <span>{neighbors.length}</span>
          </h2>
          {neighbors.length ? (
            <div>
              {neighbors.map((n) => (
                <button key={n.code} onClick={() => choose(n)}>
                  <Flag country={n} />
                  {n.name}
                  <ChevronRight size={14} />
                </button>
              ))}
            </div>
          ) : (
            <span>육상으로 접하는 국가가 없습니다.</span>
          )}
        </section>
      </div>
      {flagOpen && <Passport country={c} close={() => setFlagOpen(false)} />}
    </aside>
  );
}
