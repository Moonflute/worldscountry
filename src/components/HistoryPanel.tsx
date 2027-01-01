import { Entry, Links } from "./Entry";
import { Snapshot } from "./Trends";
import type { Country, Catalog } from "../data/catalog";
import type { Borders } from "../data/load";
import { Connections } from "./Connections";
import { dateLabel, referenceFor } from "../data/history";
import { coverage, mapCaution } from "../data/border-time";
import { geoDistance } from "d3-geo";
import { sidesAt, sitesAt, type War } from "../data/war";
import { MapPin, Swords, ChevronRight } from "lucide-react";
import { Bibliography } from "./Bibliography";
import { entryFor } from "../data/articles";

// Use exact names in the selected year. A lookup alias (e.g. 오나라)
// could otherwise surface a completely different period.
const groups: [string, string[]][] = [
  ["네 강 유역의 문명", ["메소포타미아 문명", "이집트 문명", "인더스 문명", "황허 문명"]],
  ["한반도와 만주", ["고구려", "백제", "신라", "가야", "발해", "통일 신라"]],
  ["위·촉·오와 서진", ["위나라", "촉한", "손오", "서진", "유비 세력", "손권 세력"]],
  ["중원과 북방", ["북송", "요", "남송", "금나라", "탕구트 세력권", "몽골 제국"]],
  [
    "지중해와 서아시아",
    [
      "카르타고",
      "로마 공화국",
      "아케메네스 페르시아",
      "그리스 도시 국가",
      "프톨레마이오스 왕조",
      "셀레우코스 왕조",
      "마케도니아와 그리스 동맹",
    ],
  ],
  ["로마 제국의 분할", ["서로마 제국", "동로마 제국"]],
  ["아메리카의 여러 사회", ["마야 도시 국가들", "아즈텍 제국", "잉카 제국", "타이노족", "이로쿼이"]],
  ["인도 아대륙", ["무굴 제국", "델리 술탄국", "마라타 연맹", "비자야나가라", "영국 동인도 회사령"]],
  [
    "서아프리카의 여러 나라",
    ["말리 제국", "송가이 제국", "카넴 보르누", "가나 왕국", "하우사 도시 국가들", "베냉", "오요"],
  ],
  ["분단기의 독일", ["동독", "서독"]],
  ["한반도", ["북한", "대한민국", "미군정기 남한", "소련군정기 북한"]],
];
function peerGroup(country: Country, catalog: Catalog) {
  const group = groups.find(([, names]) => names.includes(country.name));
  if (!group) return;
  const [title, names] = group;
  const countries = catalog.countries.filter(
    (other) => other !== country && names.includes(other.name),
  );
  if (countries.length) return { title, countries };
}
interface Props {
  catalog: Catalog;
  contemporaries: Country[];
  country: Country;
  borders: Borders;
  neighbors: Country[];
  modern: Catalog;
  choose: (n: Country) => void;
  clear: () => void;
  sources: () => void;
  wars?: War[];
  chooseWar: (war: War) => void;
}
export default function HistoryPanel({
  catalog,
  contemporaries,
  country: c,
  borders,
  neighbors,
  modern,
  choose,
  clear,
  sources,
  wars,
  chooseWar,
}: Props) {
  const { year, subject, links, change, locator } = c.period!;
  const era = referenceFor(year);
  const entry = entryFor(year, c.name);
  const note = entry?.note;
  const peers = peerGroup(c, catalog);
  const related = contemporaries.filter((other) => other !== c && !peers?.countries.includes(other));
  const { unmapped, source } = c.period!;
  const boundary = source === 1 ? "연도별 영역" : source === 2 ? "기본도 보정" : "기본도";
  const modernPlaces = links.flatMap((id) => modern.byCode.get(id) ?? []);
  const relatedPlaces = (c.period!.related ?? [])
    .filter((id) => !links.includes(id))
    .flatMap((id) => modern.byCode.get(id) ?? []);
  const same = modernPlaces.find(
    (n) => n.name === c.name || (n.code === "CHN" && c.name === "중화인민공화국"),
  );
  const guide = c.period!.guide;
  const localWars = wars
    ?.map((w) => ({
      w,
      distance: Math.min(...sitesAt(w, year).map((s) => geoDistance(c.center, s.point))),
    }))
    .sort((a, b) => a.distance - b.distance)
    .map(({ w }) => w);
  return (
    <Entry
      country={c}
      clear={clear}
      borders={borders}
      compact={
        <div>
          <MapPin size={14} />
          {note?.[1] ?? (locator ? "위치 참고도" : unmapped ? "지역 해설" : coverage(year) + " 국경")}
        </div>
      }
    >
      <div className="chapter history-chapter">
        {change && (
          <p className="era-caption">
            {dateLabel(year)}의 {c.name}
          </p>
        )}
        {change && <p className="local-note">{change.text}</p>}
        {note ? (
          <p className="intro">{note[2]}</p>
        ) : (
          !change && (
            <p className="intro">
              {unmapped
                ? dateLabel(year) + "의 " + c.name + "에 관한 지역 항목입니다."
                : dateLabel(year) + " 무렵 " + c.name + "의 추정 범위입니다."}
              {modernPlaces.length > 0 &&
                " 현재 " +
                  modernPlaces
                    .slice(0, 5)
                    .map((n) => n.name)
                    .join("·") +
                  (modernPlaces.length > 5 ? " 등" : "") +
                  "의 지도 기준점이 이 안에 있습니다."}
              {neighbors.length > 0 &&
                " 이 지도에서 인접한 지역은 " +
                  neighbors
                    .slice(0, 4)
                    .map((n) => n.name)
                    .join("·") +
                  (neighbors.length > 4 ? " 등" : "") +
                  "입니다."}
            </p>
          )
        )}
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
            <dt>지도 기준</dt>
            <dd>
              {locator
                ? "현대 윤곽으로 위치 표시"
                : unmapped
                  ? "해설만 제공"
                  : coverage(year) + " · " + boundary}
            </dd>
          </div>
        </dl>
        {locator ? (
          <p className="fine">
            위치를 찾을 수 있도록 Natural Earth의 현대 육지 윤곽을 사용했습니다. 당시 통치 범위나 영해는
            표시하지 않습니다. 주변 지역은 {coverage(year)} 국경 자료입니다.
          </p>
        ) : (
          <p className="fine">
            {unmapped
              ? "이 시점에는 독립된 윤곽을 따로 그리지 않았습니다. 지도에서 관련 지역을 살펴보세요."
              : source === 1
                ? "Cliopatria와 기본도, 사건별 보정을 바탕으로 그린 추정선입니다."
                : dateLabel(era.year) + " 기본도를 바탕으로 주변 영역을 반영했습니다."}{" "}
            {mapCaution(year)}
          </p>
        )}
        {localWars?.length ? (
          <section className="current-wars">
            <h2>{dateLabel(year)} 세계의 주요 전쟁</h2>
            {localWars.map((w) => (
              <button key={w.id} onClick={() => chooseWar(w)}>
                <Swords size={16} />
                <span>
                  {w.title}
                  <small>{sidesAt(w, year).join(" ↔ ")}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </section>
        ) : null}
        {peers && <Links {...peers} choose={choose} />}
        {related.length > 0 && (
          <Links title={dateLabel(year) + " 다른 지역 보기"} countries={related} choose={choose} />
        )}
        {source !== 1 &&
          [230, 270, 350].includes(era.year) &&
          ["위나라", "촉한", "손오", "유비 세력", "손권 세력", "서진", "동진", "오호십육국"].includes(
            c.name,
          ) && (
            <p className="scope-note">
              300년 중국의 윤곽을 바탕으로{" "}
              {era.year === 350 ? "남북의 여러 정권을" : "쓰촨 분지와 장강·화이허강 유역을 중심으로"}{" "}
              나눈 학습용 추정선입니다. 실제 전선과 세력 범위에는 차이가 있습니다.
            </p>
          )}
        {year <= -1000 && (
          <p className="scope-note">
            문화권과 초기 왕국의 대략적인 범위입니다. 파란 선은 위치를 비교하기 위한 현대의
            강줄기입니다.
          </p>
        )}
        <Connections key={c.name} name={c.name} code={guide} year={year} locator={locator} />
        <Bibliography ids={[...(change?.sources ?? []), ...(entry?.sources ?? [])]} />
        {neighbors.length > 0 && (
          <Links title="복원도에서 인접한 지역" countries={neighbors} choose={choose} />
        )}
        {modernPlaces.length > 0 && (
          <>
            <Links title="현재 지도에서 보기" countries={modernPlaces} choose={choose} />
            <p className="fine">
              {locator
                ? "현재 지명을 이용한 연결입니다."
                : "현재 국가·지역의 지도 기준점을 이용한 연결입니다."}{" "}
              영토나 국가의 계승 관계를 뜻하지 않습니다.
            </p>
          </>
        )}
        {relatedPlaces.length > 0 && (
          <>
            <Links title="이 지역과 관련된 현재 국가" countries={relatedPlaces} choose={choose} />
            <p className="fine">
              이 지역의 역사를 더 살펴볼 수 있는 항목입니다. 당시 영토나 계승 관계를 뜻하지 않습니다.
            </p>
          </>
        )}
        {same && year >= 1960 && <Snapshot code={same.code} year={year} />}
        <p className="context">
          <strong>
            {dateLabel(era.year)} · {era.title}
          </strong>
          {era.summary}
        </p>
        <p className="fine">
          국가·속령·문화권을 함께 표시한 복원도입니다. 경계와 연대는 근사치이며 이름이 없는 지역도
          있습니다.
        </p>
        <button className="evidence" onClick={sources}>
          {locator ? "Natural Earth" : "Cliopatria · Historical Basemaps"} · 출처와 가공 내역
        </button>
      </div>
    </Entry>
  );
}
