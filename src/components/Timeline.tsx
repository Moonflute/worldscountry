import { History, X, ArrowLeftRight, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  years,
  borderYears,
  dateLabel,
  yearDisplay,
  periods,
  firstYear,
  lastYear,
  stepYear,
  type Year,
} from "../data/history";
import type { Comparison } from "../data/border-time";
import type { Travel } from "./useReader";

export function Timeline({
  year,
  change,
  loading,
  error,
  open,
  compare,
  browse,
  leave,
  war,
}: {
  year?: Year;
  change: Travel;
  loading?: Year;
  error?: string;
  open: () => void;
  compare?: Comparison;
  browse: () => void;
  leave: () => void;
  war?: string;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const current = loading ?? year;
  // Keep the scroll rail small, even when the archive contains hundreds of revisions.
  // Choosing any tick recenters the window, including at the edges.
  const index = year ? borderYears.findLastIndex((y) => y <= year) : 0;
  const stops = year ? borderYears.slice(Math.max(0, index - 24), index + 25) : years;
  if (year && borderYears[index] !== year) stops.splice(Math.min(24, index) + 1, 0, year);

  useEffect(() => {
    const el = strip.current;
    const selected = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && selected)
      el.scrollLeft = selected.offsetLeft + (selected.offsetWidth - el.clientWidth) / 2;
  }, [year, compare]);
  return (
    <section className="timeline" aria-label="시대 선택">
      {(loading || error) && (
        <span role="status" className="time-status">
          {error || (loading && dateLabel(loading) + " 지도를 불러오는 중")}
        </span>
      )}
      {compare ? (
        <>
          <button
            className="compare-title"
            title={compare.title}
            onClick={browse}
            aria-haspopup="dialog"
          >
            <span>{compare.title}</span>
            <small>국경 변화</small>
            <ChevronDown size={15} />
          </button>
          <div className="compare-switch" role="group" aria-label="사건 전후 비교">
            {[compare.before, compare.year].map((y) => (
              <button
                key={y}
                aria-pressed={year === y}
                onClick={() => change(y, { compare: compare.id })}
              >
                {dateLabel(y)}
              </button>
            ))}
          </div>
          <button
            className="compare-end"
            onClick={leave}
            aria-label="국경 비교 닫기"
            title="국경 비교 닫기"
          >
            <X size={18} />
          </button>
        </>
      ) : (
        <>
          <div className="year-tools">
            {year && (
              <button
                aria-label="1년 전"
                title="1년 전"
                className="time-step"
                disabled={current === firstYear}
                onClick={() => change(stepYear(current!, -1), { war })}
              >
                <ChevronLeft size={17} />
              </button>
            )}
            <button
              className="time-title"
              aria-haspopup="dialog"
              aria-label={year ? dateLabel(year) + " 연도 선택" : "연도 선택"}
              onClick={open}
            >
              <History size={17} />
              <span>{year ? dateLabel(year) : "연도 선택"}</span>
              <ChevronDown size={14} />
            </button>
            {year && (
              <button
                aria-label="1년 후"
                title="1년 후"
                className="time-step"
                disabled={current === lastYear}
                onClick={() => change(stepYear(current!, 1), { war })}
              >
                <ChevronRight size={17} />
              </button>
            )}
          </div>
          <button
            onClick={browse}
            className="compare-open"
            aria-label="국경 변화"
            title="국경 변화 비교"
            aria-haspopup="dialog"
          >
            <ArrowLeftRight size={15} />
            <span>국경 변화</span>
          </button>
          <div
            className="years"
            ref={strip}
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
            }}
          >
            {stops.map((y) => (
              <button
                key={y}
                title={dateLabel(y) + (periods[y] ? " · " + periods[y] : "")}
                aria-label={dateLabel(y)}
                aria-pressed={y === year}
                onClick={() => change(y)}
              >
                {yearDisplay(y)}
              </button>
            ))}
            {!year && (
              <button aria-pressed="true" onClick={() => change()}>
                현재
              </button>
            )}
          </div>
          {year && (
            <button className="back-present" onClick={() => change()}>
              현재
            </button>
          )}
        </>
      )}
    </section>
  );
}
