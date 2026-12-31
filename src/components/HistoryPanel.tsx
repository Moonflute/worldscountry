import { Entry, Links } from "./Entry";
import { Snapshot } from "./Trends";
import type { Country, Catalog } from "../data/catalog";
import type { Borders } from "../data/load";
import { Connections } from "./Connections";
import { periods, dateLabel, eras, type Year } from "../data/history";
import { MapPin } from "lucide-react";

import { articleFor } from "../data/articles";
interface Props {
  byName: Catalog["byName"];
  country: Country;
  borders: Borders;
  neighbors: Country[];
  modern: Catalog;
  choose: (n: Country) => void;
  clear: () => void;
  sources: () => void;
}
export default function HistoryPanel({
  byName,
  country: c,
  borders,
  neighbors,
  modern,
  choose,
  clear,
  sources,
}: Props) {
  const { year: y, subject, links } = c.period!;
  const year = y as Year;
  const summary = eras.find((e) => e.year === year)!.summary;
  const note = articleFor(year, c.name);
  const modernPlaces = links.flatMap((id) => modern.byCode.get(id) ?? []);
  const same = modernPlaces.find(
    (n) => n.name === c.name || (n.code === "CHN" && c.name === "중화인민공화국"),
  );
  return (
    <Entry
      country={c}
      clear={clear}
      borders={borders}
      compact={
        <div>
          <MapPin size={14} />
          {periods[year]}
        </div>
      }
    >
      <div className="chapter history-chapter">
        <p className="era-caption">
          {dateLabel(year)} / {periods[year]}
        </p>
        <p className="intro">{note?.[2] ?? summary}</p>
        <dl>
          {note && (
            <>
              <div className="fact">
                <dt>시기</dt>
                <dd>{note[0]}</dd>
              </div>
              <div className="fact">
                <dt>중심지</dt>
                <dd>{note[1]}</dd>
              </div>
            </>
          )}
          {subject && (
            <div className="fact">
              <dt>관련 통치 세력</dt>
              <dd>{subject}</dd>
            </div>
          )}
          <div className="fact">
            <dt>지도 기준 연도</dt>
            <dd>{dateLabel(year)}</dd>
          </div>
        </dl>
        {year === -3000 && (
          <Links
            title="네 강 유역의 문명"
            countries={["메소포타미아 문명", "이집트 문명", "인더스 문명", "황허 문명"]
              .flatMap((n) => byName(n) ?? [])
              .filter((place) => place !== c)}
            choose={choose}
          />
        )}
        {year <= -1000 && (
          <p className="scope-note">
            문화권과 초기 왕국의 대략적인 범위입니다. 파란 선은 위치를 비교하기 위한 현대의
            강줄기입니다.
          </p>
        )}
        <Connections code={c.code} />
        {neighbors.length > 0 && <Links title="당시 인접 지역" countries={neighbors} choose={choose} />}
        {modernPlaces.length > 0 && (
          <>
            <Links title="현재 지도에서 보기" countries={modernPlaces} choose={choose} />
            <p className="fine">
              이 영역에 현재 국가·지역의 지도 기준점이 포함됩니다. 영토나 국가의 계승 관계를 뜻하지
              않습니다.
            </p>
          </>
        )}
        {same && year >= 1960 && <Snapshot code={same.code} year={year} />}
        {note && <p className="context">{summary}</p>}
        <p className="fine">
          국가·속령·문화권을 함께 표시한 복원도입니다. 경계와 연대는 근사치이며 이름이 없는 지역도
          있습니다.
        </p>
        <button className="evidence" onClick={sources}>
          Historical Basemaps · 출처와 가공 내역
        </button>
      </div>
    </Entry>
  );
}
