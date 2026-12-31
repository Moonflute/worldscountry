import { History, ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  years,
  dateLabel,
  yearDisplay,
  periods,
  firstYear,
  lastYear,
  stepYear,
  type Year,
} from "../data/history";
import type { Travel } from "./useReader";

export function Timeline({
  year,
  change,
  loading,
  error,
  open,
  war,
}: {
  year?: Year;
  change: Travel;
  loading?: Year;
  error?: string;
  open: () => void;
  war?: string;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const current = loading ?? year;
  const stops = [...years, ...(year && !years.includes(year) ? [year] : [])].sort((a, b) => a - b);
  useEffect(() => {
    const el = strip.current;
    const selected = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && selected)
      el.scrollLeft = selected.offsetLeft + (selected.offsetWidth - el.clientWidth) / 2;
  }, [year]);
  return (
    <section className="timeline" aria-label="시대 선택">
      {(loading || error) && (
        <span role="status" className="time-status">
          {error || (loading && dateLabel(loading) + " 지도를 불러오는 중")}
        </span>
      )}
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
    </section>
  );
}
