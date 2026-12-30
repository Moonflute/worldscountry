import { useLayoutEffect, useRef, useState } from "react";
import { Earth, Map, Layers, Plus, Minus, LocateFixed, Scan, Check, Info } from "lucide-react";
import { Controller, defaults } from "../atlas/controller";
import type { Mode } from "../atlas/camera";
import type { AtlasData } from "../data/load";
import type { Country } from "../data/catalog";
import { Flag } from "./Flag";
import { useDismiss } from "./useDismiss";

interface MapProps {
  atlas: AtlasData;
  country?: Country;
  choose: (country: Country) => void;
  clear: () => void;
  focusId: number;
  showSources: () => void;
}

export function MapView({ atlas, country, choose, clear, focusId, showSources }: MapProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLButtonElement>(null);
  const scale = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const [mode, setMode] = useState<Mode>("map");
  const [prefs, setPrefs] = useState(defaults);
  const [open, setOpen] = useState(false);
  const settings = useDismiss(open, () => setOpen(false));
  const previousFocus = useRef(focusId);

  useLayoutEffect(() => {
    const instance = new Controller(
      canvas.current!,
      marker.current!,
      scale.current!,
      atlas,
      { country, mode, prefs },
      choose,
    );
    controller.current = instance;
    return () => instance.dispose();
  }, [atlas, choose]);

  useLayoutEffect(() => {
    controller.current?.update({ country, mode, prefs }, focusId !== previousFocus.current);
    previousFocus.current = focusId;
  }, [country, mode, prefs, focusId]);

  return (
    <section className={"map-area " + mode + (country ? " selected" : "")} aria-label="세계 지도">
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label={mode === "map" ? "2D 지도" : "3D 지구본"}
        aria-describedby="map-help"
      />
      <span className="sr-only" id="map-help">
        방향키로 이동, 더하기와 빼기 키로 확대와 축소, Home 키로 원래 위치로 돌아갑니다. 국가 검색에서도
        나라를 선택할 수 있습니다.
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
              <Flag country={country} />
              {country.name}
            </span>
            <i />
          </>
        )}
      </button>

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
              {(["terrain", "names", "grid"] as const).map((k) => (
                <button
                  key={k}
                  role="switch"
                  aria-checked={prefs[k]}
                  onClick={() => setPrefs({ ...prefs, [k]: !prefs[k] })}
                >
                  {{ terrain: "지형 음영", names: "지명 표시", grid: "위도·경도선" }[k]}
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
        <button
          title="선택 위치로 돌아가기"
          aria-label="선택 위치로 돌아가기"
          className="tool"
          onClick={() => controller.current?.reset()}
        >
          <LocateFixed />
        </button>
        <button
          title="세계 전체 보기"
          aria-label="세계 전체 보기"
          className="tool"
          onClick={() => {
            if (country) clear();
            else controller.current?.reset();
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
      </div>
    </section>
  );
}
