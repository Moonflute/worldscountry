import { createRoot } from "react-dom/client";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import type { Country } from "./data/catalog";
import { loadAtlas, type AtlasData } from "./data/load";
import { Header } from "./components/Header";
import { MapView } from "./components/MapView";
import { CountryPanel } from "./components/CountryPanel";
import { Sources } from "./components/Sources";
import "@fontsource-variable/manrope";
import "./style.css";
import "./quiz/quiz.css";
import { Trophy, X } from "lucide-react";
import type { Round, Guess } from "./quiz/game";
import { answer, advance } from "./quiz/scoring";
import { regionViews } from "./quiz/regions";

const Quiz = lazy(() => import("./quiz/Quiz").then((module) => ({ default: module.Quiz })));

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
  const [quiz, setQuiz] = useState(location.hash === "#quiz");
  const [round, setRound] = useState<Round>();
  const activeQuestion = round?.questions[round.index];
  const mapQuiz = quiz && activeQuestion?.kind === "map";
  const answered = !!(round && round.answers[round.index]);
  const openQuiz = () => {
    history.pushState(null, "", "#quiz");
    setQuiz(true);
    setRound(undefined);
  };
  const exit = () => {
    history.replaceState(null, "", "#" + (country?.code ?? "world"));
    setQuiz(false);
    setRound(undefined);
    setFocusId((id) => id + 1);
  };
  const pick = useCallback((choice: Guess) => {
    setRound((r) => (r ? answer(r, choice) : r));
  }, []);
  const next = () => {
    setRound((r) => (r ? advance(r) : r));
  };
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
      setQuiz(location.hash === "#quiz");
      setRound(undefined);
      if (location.hash !== "#quiz") setCountry(route());
      setFocusId((id) => id + 1);
    };
    window.addEventListener("hashchange", pop);
    return () => window.removeEventListener("hashchange", pop);
  }, [catalog]);

  useEffect(() => {
    document.title = (quiz ? "세계 퀴즈" : country ? country.name : "세계 지도") + " · World Atlas";
  }, [country, quiz]);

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
      {quiz ? (
        <header className="playing-header">
          <div>
            <Trophy size={21} />
            세계 퀴즈
          </div>
          {round && (
            <span>
              맞힌 문제 <b>{round.answers.filter((a) => a.correct).length}</b>
            </span>
          )}
          <button onClick={exit}>
            <X size={18} />
            나가기
          </button>
        </header>
      ) : (
        <Header
          openQuiz={openQuiz}
          choose={choose}
          catalog={catalog}
          current={country}
          saved={saved.flatMap((id) => catalog.byCode.get(id) ?? [])}
        />
      )}
      <main className={mapQuiz ? "map-quiz" : ""}>
        <MapView
          {...{ atlas, clear, focusId, showSources }}
          country={quiz ? (mapQuiz && answered ? activeQuestion.target : undefined) : country}
          quiz={mapQuiz}
          region={mapQuiz && round ? regionViews[round.continent] : undefined}
          locked={quiz && (!mapQuiz || answered)}
          choose={mapQuiz ? pick : choose}
        />
        {quiz && (
          <Suspense fallback={null}>
            <Quiz {...{ atlas, round, pick, setRound, next, exit }} />
          </Suspense>
        )}
        {!quiz && country && (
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
        {sources && <Sources country={quiz ? undefined : country} close={() => setSources(false)} />}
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

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {
      // Continue online if browser policy or storage blocks installation.
    });
  });
}
