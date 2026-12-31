import { useEffect, useState, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { indicators, metrics, short, type Indicator } from "../data/indicators";
import type { Country } from "../data/catalog";

type Rows = Partial<Record<Indicator, (number | null)[]>>;
type Dataset = { years: number[]; series: Record<string, Rows> };
let cache: Promise<Dataset> | undefined;
function useSeries(code: string) {
  const [data, setData] = useState<Dataset>();
  useEffect(() => {
    let keep = true;
    cache ??= fetch(import.meta.env.BASE_URL + "data/trends.json").then((r) => {
      if (!r.ok) throw new Error();
      return r.json();
    });
    cache
      .then((d) => {
        if (keep) setData(d);
      })
      .catch(() => {
        cache = undefined;
      });
    return () => {
      keep = false;
    };
  }, []);
  return data && { years: data.years, row: data.series[code] };
}

export function Snapshot({ code, year }: { code: string; year: number }) {
  const data = useSeries(code);
  if (!data?.row) return null;
  const rows = metrics.flatMap((m) => {
    const value = data.row[m]?.[data.years.indexOf(year)];
    return typeof value === "number" ? [{ m, value }] : [];
  });
  if (!rows.length) return null;
  return (
    <section className="period-stats">
      <h2>{year}년 통계</h2>
      <dl>
        {rows.map(({ m, value }) => (
          <div className="fact" key={m}>
            <dt>{indicators[m].title}</dt>
            <dd>
              {short(value)} {indicators[m].unit}
            </dd>
          </div>
        ))}
      </dl>
      <p className="fine">세계은행 WDI · 당시 국경과 통계 집계 범위가 다를 수 있습니다.</p>
    </section>
  );
}

export function Trends({
  country,
  defaultMetric = "population",
}: {
  country: Country;
  defaultMetric?: Indicator;
}) {
  const data = useSeries(country.code);
  const [metric, select] = useState<Indicator>(defaultMetric);
  const [at, setAt] = useState<number>();
  const id = useRef("line-" + country.code);
  if (!data?.row) return null;
  const available = metrics.filter((m) => (data.row[m]?.filter((n) => n != null).length ?? 0) > 1);
  if (!available.length) return null;
  const active = available.includes(metric) ? metric : available[0];
  const { unit, title } = indicators[active];
  const series = data.row[active]!;
  const points = series.flatMap((n, i) => (n == null ? [] : [{ n, year: data.years[i] }]));
  const first = points[0],
    last = points[points.length - 1];
  const min = Math.min(...points.map((p) => p.n)),
    max = Math.max(...points.map((p) => p.n));
  const plot = points.map((p) => ({
    ...p,
    x: 6 + (308 * (p.year - first.year)) / (last.year - first.year),
    y: 69 - (59 * (p.n - min)) / (max - min || 1),
  }));
  const path = plot.map(({ x, y }, i) => (i ? "L" : "M") + x + "," + y).join("");
  const now = plot[at ?? plot.length - 1] ?? plot[plot.length - 1];
  function inspect(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 320;
    setAt(plot.reduce((best, p, i) => (Math.abs(x - p.x) < Math.abs(plot[best].x - x) ? i : best), 0));
  }
  return (
    <section className="trend">
      <div className="section-head">
        <h2>지표 추이</h2>
        <label>
          {title}
          <ChevronDown size={14} />
          <select
            aria-label="추이 지표"
            value={active}
            onChange={(e) => {
              select(e.target.value as Indicator);
              setAt(undefined);
            }}
          >
            {available.map((m) => (
              <option key={m} value={m}>
                {indicators[m].title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="trend-value">
        <strong>
          {short(now.n)} {unit}
        </strong>{" "}
        {now.year}년
      </div>
      <div
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label={title + " 추이"}
        aria-valuemin={0}
        aria-valuemax={plot.length - 1}
        aria-valuenow={at ?? plot.length - 1}
        aria-valuetext={now.year + "년 " + short(now.n) + unit}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            setAt(
              Math.max(
                0,
                Math.min(plot.length - 1, (at ?? plot.length - 1) + (e.key === "ArrowLeft" ? -1 : 1)),
              ),
            );
          }
        }}
        onPointerMove={inspect}
        onPointerDown={inspect}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setAt(undefined);
        }}
      >
        <svg viewBox="0 0 320 78" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id={id.current} x2="0" y2="1">
              <stop stopColor="#277a84" stopOpacity=".19" />
              <stop offset="1" stopColor="#277a84" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path d={path + " V78H6Z"} fill={"url(#" + id.current + ")"} />
          <path d={path} fill="none" stroke="#1a6574" strokeWidth="2.15" strokeLinejoin="round" />
          <path d={"M" + now.x + " " + now.y + "V78"} stroke="#94401c" strokeDasharray="3 3" />
          <circle cx={now.x} cy={now.y} r="4" fill="#bd4b24" stroke="white" strokeWidth="1.7" />
        </svg>
      </div>
      <div className="axis">
        <span>{first.year}</span>
        <span>세계은행 WDI</span>
        <span>{last.year}</span>
      </div>
    </section>
  );
}
