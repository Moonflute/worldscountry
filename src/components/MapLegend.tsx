import { ChartNoAxesColumn, ChevronDown } from "lucide-react";
import { indicators, metrics, colors, short, type Indicator } from "../data/indicators";
import type { Country } from "../data/catalog";

export function Thematic({
  value,
  select,
  country,
}: {
  value: Indicator | "";
  select: (v: Indicator | "") => void;
  country?: Country;
}) {
  const item = value && indicators[value];
  const entry = item && country ? item.value(country) : null;
  return (
    <div className="thematic">
      <label>
        <ChartNoAxesColumn size={17} />
        {item ? item.title : "주제도"}
        <ChevronDown size={15} />
        <select
          aria-label="주제도 선택"
          value={value}
          onChange={(e) => select(e.target.value as Indicator | "")}
        >
          <option value="">일반 지도</option>
          {metrics.map((m) => (
            <option value={m} key={m}>
              {indicators[m].title}
            </option>
          ))}
        </select>
      </label>
      {item && (
        <div className="map-key">
          <strong>
            {item.title} · {item.unit}
          </strong>
          <span>2024</span>
          <div className="ramp">
            {colors.map((color) => (
              <i key={color} style={{ background: color }} />
            ))}
          </div>
          <div className="breaks">
            {item.breaks.map((n) => (
              <span key={n}>{short(n)}</span>
            ))}
          </div>
          <div className="selected-stat">
            {country ? (
              <>
                {country.name}{" "}
                <b>
                  {entry?.year === 2024
                    ? short(entry.value) + (item.unit === "%" ? "" : " ") + item.unit
                    : "자료 없음"}
                </b>
              </>
            ) : (
              "회색은 자료 없음"
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function North() {
  return (
    <svg className="north" viewBox="0 0 80 94" aria-hidden="true">
      <text
        x="40"
        y="14"
        textAnchor="middle"
        fill="currentColor"
        fontFamily="Georgia,serif"
        fontSize="15"
        fontWeight="bold"
      >
        N
      </text>
      <g transform="translate(40,54)" stroke="currentColor" fill="none">
        <circle r="24" strokeWidth="1" />
        <circle r="20" strokeWidth=".6" />
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d="M0-21v-3"
            strokeWidth={i % 3 === 0 ? 1.5 : 0.5}
            transform={"rotate(" + i * 15 + ")"}
          />
        ))}
        {[45, 135, 225, 315].map((angle) => (
          <path d="M-3 0L0 -23L3 0Z" fill="#fffcf3" key={angle} transform={"rotate(" + angle + ")"} />
        ))}
        {[0, 90, 180, 270].map((angle) => (
          <g key={angle} transform={"rotate(" + angle + ")"} strokeWidth=".9">
            <path d="M-5 -5L0 -34L5 -5L0 0Z" fill="#fffcf3" />
            <path d="M0 -34L5 -5L0 0Z" fill={angle ? "currentColor" : "#b63317"} />
          </g>
        ))}
        <circle r="3" fill="#fffcf3" />
      </g>
    </svg>
  );
}
