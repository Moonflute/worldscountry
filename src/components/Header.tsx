import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, Bookmark, Search, Shuffle, Trophy, X } from "lucide-react";
import type { Catalog, Country } from "../data/catalog";
import { Flag } from "./Flag";
import { useDismiss } from "./useDismiss";

interface HeaderProps {
  catalog: Catalog;
  choose: (c: Country) => void;
  saved: Country[];
  current?: Country;
  openQuiz: () => void;
}

function Result({ country }: { country: Country }) {
  return (
    <>
      <Flag country={country} />
      <span className="result-name">
        {country.name}
        <small>
          {country.english}
          {country.capitals.length > 0 && " · " + country.capitals.map((c) => c.ko).join(", ")}
        </small>
      </span>
      <span className="result-code">{country.code}</span>
    </>
  );
}

function CountrySearch({ catalog, choose }: HeaderProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const ref = useDismiss(open, () => setOpen(false));
  const results = catalog.search(query);

  function pick(country: Country) {
    choose(country);
    setQuery("");
    setIndex(0);
    setOpen(false);
    input.current?.blur();
  }

  useEffect(() => {
    const shortcut = (event: globalThis.KeyboardEvent) => {
      if (
        event.key === "/" &&
        event.target !== input.current &&
        !event.metaKey &&
        !event.ctrlKey &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    if (open) document.getElementById("country-" + index)?.scrollIntoView({ block: "nearest" });
  }, [open, index, query]);

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") {
      e.currentTarget.blur();
      setOpen(false);
      return;
    }
    if (e.key === "Enter" && results[index] && open) {
      e.preventDefault();
      pick(results[index]);
      return;
    }
    if (!["ArrowUp", "ArrowDown"].includes(e.key) || !results.length) return;
    e.preventDefault();
    setOpen(true);
    setIndex((value) => (value + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
  }

  return (
    <div className="search" ref={ref}>
      <div className="search-field">
        <Search size={20} aria-hidden />
        <input
          ref={input}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-label="국가명 또는 수도 검색"
          placeholder="국가명 또는 수도 검색"
          value={query}
          aria-expanded={open}
          aria-controls="countries"
          aria-activedescendant={open && results[index] ? "country-" + index : undefined}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            setIndex(0);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKey}
        />
        {query ? (
          <button
            className="bare"
            aria-label="검색어 지우기"
            onClick={() => {
              setIndex(0);
              setQuery("");
              input.current?.focus();
            }}
          >
            <X size={18} />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      {open && (
        <div className="popover search-results">
          <div className="list-head">
            <strong>{query.trim() ? "검색 결과" : "모든 국가 및 지역"}</strong>
            <span>{results.length}개</span>
          </div>
          <div id="countries" className="results" role="listbox" aria-label="국가 목록">
            {results.map((c, i) => (
              <button
                type="button"
                key={c.code}
                id={"country-" + i}
                role="option"
                tabIndex={-1}
                aria-selected={index === i}
                onPointerDown={(e) => {
                  if (e.pointerType === "mouse") e.preventDefault();
                }}
                onClick={() => pick(c)}
              >
                <Result country={c} />
              </button>
            ))}
          </div>
          {!results.length && (
            <div className="empty" role="status">
              일치하는 국가가 없습니다.
              <br />
              국가명, 수도 또는 국가 코드를 입력해 보세요.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Header(props: HeaderProps) {
  const { catalog, choose, saved, current } = props;
  const [open, setOpen] = useState(false);
  const savedRef = useDismiss(open, () => setOpen(false));
  function random() {
    const pool = catalog.countries.filter((c) => c.code !== current?.code && c.unMember);
    choose(pool[Math.floor(Math.random() * pool.length)]);
  }

  return (
    <header>
      <button
        className="brand"
        aria-label="World Atlas 홈"
        onClick={() => choose(catalog.byCode.get("KOR")!)}
      >
        <img src="./atlas.svg" width="39" height="39" alt="" />
        <span>World Atlas</span>
      </button>
      <CountrySearch {...props} />
      <nav aria-label="국가 탐색">
        <button className="nav-button" aria-label="랜덤 국가" title="랜덤 국가" onClick={random}>
          <Shuffle />
          <span>랜덤 국가</span>
        </button>
        <div className="sep" />
        <div className="saved" ref={savedRef}>
          <button
            className="nav-button"
            aria-label="저장한 국가"
            title="저장한 국가"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Bookmark />
            <span>저장한 국가</span>
            {saved.length > 0 && <b>{saved.length}</b>}
          </button>
          {open && (
            <div className="popover saved-list">
              <div className="list-head">
                <strong>저장한 국가</strong>
                <span>{saved.length}개</span>
              </div>
              <div className="results">
                {saved.map((c) => (
                  <button
                    key={c.code}
                    onClick={() => {
                      choose(c);
                      setOpen(false);
                    }}
                  >
                    <Result country={c} />
                    <ArrowUpRight size={16} />
                  </button>
                ))}
              </div>
              {!saved.length && (
                <div className="empty">
                  <Bookmark size={26} />
                  국가 정보에서 북마크를 누르면
                  <br />이 기기에 저장됩니다.
                </div>
              )}
            </div>
          )}
        </div>
        <button className="launch-quiz" onClick={props.openQuiz} aria-label="퀴즈" title="세계 퀴즈">
          <Trophy size={18} />
          퀴즈
        </button>
      </nav>
    </header>
  );
}
