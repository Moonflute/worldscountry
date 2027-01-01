import { X } from "lucide-react";
import { comparisons } from "../data/border-time";
import { dateLabel, referenceFor } from "../data/history";
import type { AtlasData } from "../data/load";

// Keep the existing reader column (or mobile peek) in place. No photos,
// silhouettes, charts or per-country lookups to mount on each frame.
export default function PeriodEntry({ view, clear }: { view: AtlasData; clear: () => void }) {
  const { year, conflicts, contemporaries } = view;
  const era = year && referenceFor(year);
  const events = comparisons.filter((event) => event.year === year);
  const headline = events.map((event) => event.title).join(" · ");
  const regions = [...new Set(events.map((event) => event.area))].join(" · ");
  return (
    <aside className="entry period-entry" aria-label="시대 배경">
      <div className="period-heading">
        <button onClick={clear} aria-label="시대 배경 닫기">
          <X size={19} />
        </button>
        <strong>
          {year ? dateLabel(year) : "현재"}
          {regions && " · " + regions}
        </strong>
        <h1>{headline || (era ? era.title : "세계 지도")}</h1>
      </div>
      {era ? (
        <div className="period-body">
          <h2>{headline ? era.title : "시대 배경"}</h2>
          <p>{era.summary}</p>
          {!!conflicts?.length && (
            <>
              <h2>진행 중인 전쟁</h2>
              <p>{conflicts.map((w) => w.title).join(" · ")}</p>
            </>
          )}
          {!!contemporaries?.length && (
            <>
              <h2>같은 시대의 나라와 문화권</h2>
              <p>{contemporaries.map((c) => c.name).join(" · ")}</p>
            </>
          )}
        </div>
      ) : (
        <div className="period-body">
          <h2>{view.catalog.countries.length}개 국가·지역</h2>
          <p>지도에서 나라를 누르면 국가 정보를 볼 수 있습니다.</p>
        </div>
      )}
    </aside>
  );
}
