import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import { getGuide } from "../data/guide";
import { dateLabel } from "../data/history";

export function Connections({
  code,
  year,
  name,
  locator,
}: {
  code?: string;
  year?: number;
  name?: string;
  locator?: string;
}) {
  const [lookup, setLookup] = useState<Awaited<ReturnType<typeof getGuide>>>();
  const [all, setAll] = useState(false);
  useEffect(() => {
    let alive = true;
    getGuide()
      .then((fn) => {
        if (alive) setLookup(() => fn);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const links = lookup?.(code, name, locator);
  if (!links) return null;
  const { versions, events, highlights } = links;
  if (!events.length && versions.length <= 1 && !highlights.length) return null;
  return (
    <section className="connections">
      <h2>역사의 흐름</h2>
      {highlights.length > 0 && (
        <div className="historical-points" aria-label="주요 연도와 사건">
          {highlights.map(([path, at, title]) => (
            <a key={path} href={"#" + path} aria-current={at === year ? "date" : undefined}>
              <time>{dateLabel(at)}</time>
              <span>{title}</span>
              <ArrowRight size={14} />
            </a>
          ))}
        </div>
      )}
      {versions.length > 1 && (
        <div className="versions" aria-label="같은 항목의 다른 시점">
          {versions.map(([id, y, name]) => (
            <a
              key={id}
              href={"#" + id}
              title={name}
              aria-current={code === id && (year === undefined || year === y) ? "date" : undefined}
            >
              {y ? dateLabel(y) : "현재"}
            </a>
          ))}
        </div>
      )}
      {(all ? events : events.slice(0, 3)).map(
        ({ target: [id, year, name], before, when, kind, text }) => (
          <div className="event" key={id + when}>
            <div className="event-date">
              {dateLabel(when)} <span>{kind}</span>
            </div>
            <a href={"#" + id}>
              {before ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
              <span>{name}</span>
              <small>{year ? dateLabel(year) : "현재"} 지도</small>
            </a>
            <p>{text}</p>
          </div>
        ),
      )}
      {events.length > 3 && (
        <button aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "접기" : "나머지 " + (events.length - 3) + "개 연결 보기"}
          <ChevronDown size={15} />
        </button>
      )}
    </section>
  );
}
