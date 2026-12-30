import { createRoot } from "react-dom/client";
import { useCallback, useEffect, useState } from "react";
import type { Country } from "./data/catalog";
import { loadAtlas, type AtlasData } from "./data/load";
import { Header } from "./components/Header";
import { MapView } from "./components/MapView";
import { CountryPanel } from "./components/CountryPanel";
import { Sources } from "./components/Sources";
import "@fontsource-variable/pretendard";
import "@fontsource-variable/manrope";
import "./style.css";

const storageKey = "world-atlas:saved:v1";
function savedCountries() {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (Array.isArray(ids)) return [...new Set(ids.filter((x): x is string => typeof x === "string"))];
  } catch {
    /* Private browsing may restrict storage. */
  }
  return [];
}

function App({ atlas }: { atlas: AtlasData }) {
  const { catalog } = atlas;
  const route = () => {
    const hash = location.hash.slice(1).toUpperCase();
    return hash === "WORLD" ? undefined : catalog.byCode.get(hash) || catalog.byCode.get("KOR");
  };
  const [country, setCountry] = useState(route);
  const [focusId, setFocusId] = useState(0);
  const [saved, setSaved] = useState(savedCountries);
  const [sources, setSources] = useState(false);
  const [temporary, setTemporary] = useState(false);

  const choose = useCallback((next?: Country) => {
    const hash = "#" + (next?.code ?? "world");
    if (location.hash !== hash) history.pushState(null, "", hash);
    setCountry(next);
    setFocusId((id) => id + 1);
  }, []);

  useEffect(() => {
    const pop = () => {
      setCountry(route());
      setFocusId((id) => id + 1);
    };
    window.addEventListener("hashchange", pop);
    return () => window.removeEventListener("hashchange", pop);
  }, [catalog]);

  useEffect(() => {
    document.title = (country ? country.name : "세계 지도") + " · World Atlas";
  }, [country]);

  function toggle() {
    if (!country) return;
    const code = country.code;
    const next = saved.includes(code) ? saved.filter((id) => id !== code) : [code, ...saved];
    setSaved(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setTemporary(true);
    }
  }
  const clear = () => choose();
  const showSources = () => setSources(true);
  return (
    <>
      <Header
        choose={choose}
        catalog={catalog}
        current={country}
        saved={saved.flatMap((id) => catalog.byCode.get(id) ?? [])}
      />
      <main>
        <MapView {...{ country, atlas, choose, clear, focusId, showSources }} />
        {country && (
          <CountryPanel
            key={country.code}
            country={country}
            choose={choose}
            clear={clear}
            toggle={toggle}
            showSources={showSources}
            saved={saved.includes(country.code)}
            neighbors={catalog.neighbors(country)}
          />
        )}
        {temporary && (
          <button className="notice" onClick={() => setTemporary(false)}>
            브라우저 설정으로 이 탭에서만 저장됩니다. ×
          </button>
        )}
        {sources && <Sources country={country} close={() => setSources(false)} />}
      </main>
    </>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(
  <div className="loading">
    <img src="./atlas.svg" alt="세계 지도를 불러오는 중" />
  </div>,
);
loadAtlas()
  .then((atlas) => root.render(<App atlas={atlas} />))
  .catch(() => {
    root.render(
      <div className="loading" role="alert">
        지도를 불러오지 못했습니다. <button onClick={() => location.reload()}>다시 시도</button>
      </div>,
    );
  });
