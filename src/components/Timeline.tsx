import { History, ChevronLeft, ChevronRight, ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { years, eras, dateLabel, yearDisplay, periods, type Year } from "../data/history";

const stops = [...years, undefined];
const groups = [
  ["고대 문명", -501],
  ["고대 국가와 제국", 499],
  ["중세 세계", 1499],
  ["근세와 근대", 1899],
  ["20세기와 현재", Infinity],
] as const;

export function Timeline({
  year,
  change,
  loading,
  error,
}: {
  year?: Year;
  change: (year?: Year) => void;
  loading?: Year;
  error?: string;
}) {
  const index = stops.indexOf(year);
  const strip = useRef<HTMLDivElement>(null);
  const all = useRef<HTMLDialogElement>(null);
  const [opened, open] = useState(false);
  useEffect(() => {
    const el = strip.current;
    const selected = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && selected)
      el.scrollLeft = selected.offsetLeft + (selected.offsetWidth - el.clientWidth) / 2;
  }, [year]);
  useEffect(() => {
    if (opened) all.current?.showModal();
  }, [opened]);
  function pick(next?: number) {
    all.current?.close();
    change(next);
  }
  return (
    <section className="timeline" aria-label="시대 선택">
      {(loading || error) && (
        <span role="status" className="time-status">
          {error || (loading && dateLabel(loading) + " 지도를 불러오는 중")}
        </span>
      )}
      <button
        className="time-title"
        aria-haspopup="dialog"
        aria-label="전체 시대 선택"
        onClick={() => open(true)}
      >
        <History size={18} />
        <span>시대</span>
        <ChevronDown size={14} />
      </button>
      <button
        aria-label="이전 시대"
        className="time-step"
        disabled={!index}
        onClick={() => change(stops[index - 1])}
      >
        <ChevronLeft size={17} />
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
            key={y || "now"}
            title={y ? dateLabel(y) + " · " + periods[y] : "현재 세계 지도"}
            aria-label={y ? dateLabel(y) : "현재"}
            aria-pressed={y === year}
            onClick={() => change(y)}
          >
            {y ? yearDisplay(y) : "현재"}
          </button>
        ))}
      </div>
      <button
        className="time-step"
        aria-label="다음 시대"
        disabled={index === stops.length - 1}
        onClick={() => change(stops[index + 1])}
      >
        <ChevronRight size={17} />
      </button>
      {opened && (
        <dialog
          ref={all}
          aria-label="시대별 지도"
          className="epoch-dialog"
          onClose={() => open(false)}
          onClick={(e) => {
            if (e.currentTarget === e.target) all.current?.close();
          }}
        >
          <article>
            <div className="epoch-title">
              <h2>시대별 지도</h2>
              <button
                className="round"
                aria-label="시대 선택 닫기"
                onClick={() => all.current?.close()}
              >
                <X size={19} />
              </button>
            </div>
            <p>
              국경과 문화권을 복원한 대표 시점입니다. 선택한 곳에 자료가 없으면 그 시대의 대표 항목을
              엽니다.
            </p>
            {groups.map(([title, until], i) => (
              <section key={title}>
                <h3>{title}</h3>
                <div>
                  {eras
                    .filter((e) => e.year > (groups[i - 1]?.[1] ?? -Infinity) && e.year <= until)
                    .map((e) => (
                      <button key={e.year} aria-pressed={year === e.year} onClick={() => pick(e.year)}>
                        <b>{dateLabel(e.year)}</b>
                        {e.title}
                      </button>
                    ))}
                  {until === Infinity && (
                    <button aria-pressed={!year} onClick={() => pick()}>
                      <b>현재</b>현대 국가·지역 250곳
                    </button>
                  )}
                </div>
              </section>
            ))}
          </article>
        </dialog>
      )}
    </section>
  );
}
