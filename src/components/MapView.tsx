import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Earth, Map, Layers, Plus, Minus, LocateFixed, Scan, Check, Info, Swords } from "lucide-react";
import { Controller, defaults } from "../atlas/controller";
import type { Mode, RegionView } from "../atlas/camera";
import type { AtlasData } from "../data/load";
import type { Country } from "../data/catalog";
import { Flag } from "./Flag";
import { useDismiss } from "./useDismiss";

import { sitesAt, warRegion, type War, type WarSite } from "../data/war";
import type { ComparisonView } from "../data/border-time";
import { dateLabel, referenceFor, mapTag } from "../data/history";
import { Thematic, North } from "./MapLegend";
import { paint, historicalColors, type Indicator } from "../data/indicators";

interface MapProps {
  reader: boolean;
  playing: boolean;
  quiz?: boolean;
  obscured?: boolean;
  conquered?: ReadonlySet<string>;
  comparison?: ComparisonView;
  region?: RegionView;
  locked?: boolean;
  atlas: AtlasData;
  country?: Country;
  choose: (country: Country) => void;
  clear: () => void;
  focusId: number;
  showSources: () => void;
  war?: War;
  site?: WarSite;
  chooseWar: (war: War, site?: WarSite) => void;
  openHistory: () => void;
  openWars: () => void;
}

export function MapView({
  atlas,
  country,
  choose,
  clear,
  focusId,
  showSources,
  war,
  site,
  chooseWar,
  openHistory,
  openWars,
  reader,
  playing,
  quiz = false,
  obscured = false,
  conquered,
  region: quizRegion,
  comparison,
  locked = false,
}: MapProps) {
  const planet = useRef<HTMLCanvasElement>(null);
  const [miss, setMiss] = useState(false);
  useEffect(() => {
    if (!miss) return;
    const timer = window.setTimeout(() => setMiss(false), 1700);
    return () => clearTimeout(timer);
  }, [miss]);
  const action = useRef({ choose, locked });
  useLayoutEffect(() => {
    action.current = { choose, locked };
    setMiss(false);
  }, [choose, locked]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLButtonElement>(null);
  const scale = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const [mode, setMode] = useState<Mode>("map");
  const [options, setPrefs] = useState(defaults);
  const [satellite, setSatellite] = useState({ map: false, globe: true });
  const [standardPins, setStandardPins] = useState(true);
  const [comparePins, setComparePins] = useState(false);
  const events = comparison ? comparePins : standardPins;
  const showEvents = comparison ? setComparePins : setStandardPins;
  const conflicts = atlas.conflicts;
  const era = atlas.year ? referenceFor(atlas.year) : undefined;
  const onWar = (w: War, s?: WarSite) => {
    showEvents(true);
    chooseWar(w, s);
  };
  useEffect(() => {
    if (war) setStandardPins(true);
  }, [war, site]);
  const sites = useMemo(() => {
    if (!atlas.year || !conflicts?.length) return [];
    const all = (war ? [war] : conflicts).flatMap((w) => sitesAt(w, atlas.year!));
    if (site) all.sort((a, b) => Number(b.label === site.label) - Number(a.label === site.label));
    return all;
  }, [atlas, conflicts, war, site]);
  const region = useMemo(
    () => (war ? warRegion(sites, site) : quizRegion),
    [war, sites, site, quizRegion],
  );
  const [theme, setTheme] = useState<Indicator | "">("");
  const fills = useMemo(() => {
    if (atlas.year) {
      const colors = historicalColors(atlas.countriesByArea);
      if (comparison) colors.set(comparison.owner.code, comparison.earlier ? "#e79550" : "#23a796");
      return colors;
    }
    return reader && theme ? paint(atlas.catalog.countries, theme) : undefined;
  }, [atlas, theme, reader, comparison]);
  // The dialog backdrop needs only the lightweight vector overview.
  const prefs = {
    ...options,
    playing,
    comparison,
    terrain: !obscured && (!!atlas.year || (options.terrain && !conquered && !fills)),
    fills,
    reader,
    names: options.names && !quiz && !obscured,
    grid: options.grid && !obscured,
    satellite: !atlas.year && satellite[mode],
    conquered,
    obscured,
  };
  const [open, setOpen] = useState(false);
  const settings = useDismiss(open, () => setOpen(false));
  const previousFocus = useRef(focusId);

  useLayoutEffect(() => {
    const instance = new Controller(
      canvas.current!,
      planet.current!,
      marker.current!,
      scale.current!,
      atlas,
      { country, mode, prefs, quiz, region },
      (c) => {
        if (!action.current.locked) action.current.choose(c);
      },
      () => {
        if (!action.current.locked) setMiss(true);
      },
    );
    controller.current = instance;
    return () => instance.dispose();
  }, []);

  useLayoutEffect(() => {
    controller.current?.update(
      atlas,
      { country, mode, prefs, quiz, region },
      focusId !== previousFocus.current,
    );
    previousFocus.current = focusId;
  }, [
    atlas,
    country,
    mode,
    options,
    satellite,
    quiz,
    region,
    focusId,
    conquered,
    obscured,
    reader,
    playing,
    fills,
    open,
    events,
    sites,
  ]);

  return (
    <section
      className={
        "map-area " +
        mode +
        (country && !quiz ? " selected" : "") +
        (prefs.terrain && prefs.satellite ? " satellite" : "")
      }
      aria-label="세계 지도"
    >
      <canvas ref={planet} className="planet" hidden aria-hidden="true" />
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label={mode === "map" ? "2D 지도" : "3D 지구본"}
        aria-describedby="map-help"
      />
      <span className="sr-only" id="map-help">
        방향키로 이동, 더하기와 빼기 키로 확대와 축소, Home 키로 원래 위치로 돌아갑니다. Enter 키로 화면
        중심의 나라를 선택할 수 있습니다.
      </span>
      <button
        ref={marker}
        className="marker"
        hidden
        aria-label={country?.name + " 위치로 이동"}
        onClick={() => controller.current?.reset()}
      >
        {country && (
          <>
            <span>
              {!country.period && <Flag country={country} />}
              {country.name}
            </span>
            <i />
          </>
        )}
      </button>

      {quiz && !locked && miss && (
        <div role="status" className="map-miss">
          나라의 경계 안쪽을 눌러주세요.
        </div>
      )}
      <div className="modes" aria-label="지도 보기 방식" role="group">
        <button aria-pressed={mode === "map"} onClick={() => setMode("map")}>
          <Map size={18} />
          2D 지도
        </button>
        <button aria-pressed={mode === "globe"} onClick={() => setMode("globe")}>
          <Earth size={18} />
          3D 지구본
        </button>
      </div>
      {reader && mode === "map" && <North />}
      {reader && !atlas.year && (
        <Thematic
          country={country}
          value={theme}
          select={(next) => {
            setTheme(next);
            controller.current?.reset(false, !!next);
          }}
        />
      )}
      {reader && atlas.year && era && (
        <>
          {comparison && (
            <button
              className={"compare-note" + (comparison.earlier ? " earlier" : "")}
              onClick={() => choose(comparison.owner)}
              aria-live="polite"
            >
              <small>{comparison.title}</small>
              {comparison.year >= 2014 && <small>우크라이나 영토 내 통제 범위 추정</small>}
              <span>
                <i /> {comparison.place} <b>{comparison.owner.name}</b>
              </span>
            </button>
          )}
          <button className="period-tag" title="연도 선택" onClick={openHistory}>
            {dateLabel(atlas.year)}
            <span>
              {country?.period?.locator
                ? "위치 참고"
                : country?.period?.unmapped
                  ? "해설 보기"
                  : mapTag(atlas.year, atlas.mapYear)}
            </span>
          </button>
          {!!conflicts?.length && (
            <>
              <button
                className="war-control"
                aria-label={dateLabel(atlas.year) + " 진행 중인 주요 전쟁 " + conflicts.length + "개"}
                onClick={() => {
                  showEvents(true);
                  if (conflicts.length === 1 && !war) onWar(conflicts[0]);
                  else openWars();
                }}
              >
                <Swords size={16} />
                {conflicts.length === 1 && !war
                  ? conflicts[0].title
                  : "전쟁 " + conflicts.length + "건"}
              </button>
              {events &&
                sites.map((s) => (
                  <button
                    hidden
                    type="button"
                    className={"war-site" + (s.label === site?.label ? " active" : "")}
                    key={s.war.id + s.label}
                    data-lon={s.point[0]}
                    data-lat={s.point[1]}
                    aria-label={s.war.title + " · " + s.label}
                    title={s.war.title + " · " + s.label}
                    onClick={() => onWar(s.war, s)}
                  >
                    <Swords size={15} aria-hidden />
                    <span>{s.label}</span>
                  </button>
                ))}
            </>
          )}
        </>
      )}
      <div className="controls">
        <div className="settings" ref={settings}>
          <button
            title="지도 설정"
            aria-label="지도 설정"
            className="tool"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Layers />
          </button>
          {open && (
            <div className="settings-menu">
              <strong>지도 설정</strong>
              {!!conflicts?.length && (
                <button role="switch" aria-checked={events} onClick={() => showEvents(!events)}>
                  전쟁 위치<span>{events && <Check size={14} />}</span>
                </button>
              )}
              {(["terrain", "satellite", "names", "grid"] as const)
                .filter(
                  (k) =>
                    !(quiz && k === "names") &&
                    !((conquered || fills) && k === "terrain") &&
                    (k !== "satellite" || (prefs.terrain && !atlas.year)),
                )
                .map((k) => (
                  <button
                    key={k}
                    role="switch"
                    aria-checked={prefs[k]}
                    onClick={() =>
                      k === "satellite"
                        ? setSatellite({ ...satellite, [mode]: !satellite[mode] })
                        : setPrefs({ ...options, [k]: !prefs[k] })
                    }
                  >
                    {
                      {
                        terrain: "배경 지도",
                        satellite: "위성 사진",
                        names: "지명 표시",
                        grid: "위도·경도선",
                      }[k]
                    }
                    <span>{prefs[k] && <Check size={14} />}</span>
                  </button>
                ))}
            </div>
          )}
        </div>
        <div className="tools">
          <button title="확대" aria-label="확대" onClick={() => controller.current?.zoom(1.5)}>
            <Plus />
          </button>
          <button title="축소" aria-label="축소" onClick={() => controller.current?.zoom(1 / 1.5)}>
            <Minus />
          </button>
        </div>
        {!conquered && (
          <button
            title="선택 위치로 돌아가기"
            aria-label="선택 위치로 돌아가기"
            className="tool"
            onClick={() => controller.current?.reset()}
          >
            <LocateFixed />
          </button>
        )}
        <button
          title="세계 전체 보기"
          aria-label="세계 전체 보기"
          className="tool"
          onClick={() => {
            if (country && !quiz) clear();
            else controller.current?.reset(true, true);
          }}
        >
          <Scan />
        </button>
      </div>
      <div className="map-info">
        <div className="scale" ref={scale} />
        <button onClick={showSources}>
          <Info size={14} />
          지도 데이터
        </button>
        {atlas.year && (
          <a href="./history/README.txt" target="_blank" rel="noreferrer" className="attribution">
            Seshat · A. Ourednik
          </a>
        )}
        {prefs.terrain && !atlas.year && (
          <span className="map-credits">
            {prefs.satellite ? (
              <a
                href="https://earthobservatory.nasa.gov/features/BlueMarble"
                target="_blank"
                rel="noreferrer"
              >
                NASA
              </a>
            ) : (
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                © <span className="wide-credit">OpenStreetMap</span>
                <span className="short-credit">OSM</span>
              </a>
            )}
            {" · "}
            <a
              href={prefs.satellite ? "https://cloudless.eox.at/" : "https://maps.eox.at/"}
              target="_blank"
              rel="noreferrer"
            >
              © EOX
            </a>
          </span>
        )}
      </div>
    </section>
  );
}
