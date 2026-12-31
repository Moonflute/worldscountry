import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Earth, Map, Layers, Plus, Minus, LocateFixed, Scan, Check, Info } from "lucide-react";
import { Controller, defaults } from "../atlas/controller";
import type { Mode, RegionView } from "../atlas/camera";
import type { AtlasData } from "../data/load";
import type { Country } from "../data/catalog";
import { Flag } from "./Flag";
import { useDismiss } from "./useDismiss";

import { dateLabel } from "../data/history";
import { Thematic, North } from "./MapLegend";
import { paint, historicalColors, type Indicator } from "../data/indicators";

interface MapProps {
  reader: boolean;
  quiz?: boolean;
  obscured?: boolean;
  conquered?: ReadonlySet<string>;
  region?: RegionView;
  locked?: boolean;
  atlas: AtlasData;
  country?: Country;
  choose: (country: Country) => void;
  clear: () => void;
  focusId: number;
  showSources: () => void;
}

export function MapView({
  atlas,
  country,
  choose,
  clear,
  focusId,
  showSources,
  reader,
  quiz = false,
  obscured = false,
  conquered,
  region,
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
  const [theme, setTheme] = useState<Indicator | "">("");
  const fills = useMemo(
    () =>
      atlas.year
        ? historicalColors(atlas.catalog.countries)
        : reader && theme
          ? paint(atlas.catalog.countries, theme)
          : undefined,
    [atlas, theme, reader],
  );
  // The dialog backdrop needs only the lightweight vector overview.
  const prefs = {
    ...options,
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
  }, [atlas]);

  useLayoutEffect(() => {
    controller.current?.update(
      { country, mode, prefs, quiz, region },
      focusId !== previousFocus.current,
    );
    previousFocus.current = focusId;
  }, [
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
    fills,
    open,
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
      {reader && atlas.year && (
        <div className="period-tag">
          {dateLabel(atlas.year)}
          <span>{atlas.year <= -1000 ? "문화권" : "역사 지도"}</span>
        </div>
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
            © A. Ourednik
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
