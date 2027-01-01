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
import "./reader.css";
import { useReader } from "./components/useReader";
import { dateLabel, readerHash, yearOf } from "./data/history";
import type { EpochTab } from "./components/EpochDialog";
import { Timeline } from "./components/Timeline";
import { UpdateNotice } from "./components/UpdateNotice";

import { Trophy, X } from "lucide-react";
import type { Round, Guess } from "./quiz/game";
import { answer } from "./quiz/scoring";
import { conquestKey, readConquest } from "./quiz/conquered";
import { regionViews } from "./quiz/regions";

// Deep links load the game code alongside the atlas. Map-only visits defer it.
const EpochDialog = lazy(() => import("./components/EpochDialog"));
const ConflictPanel = lazy(() => import("./components/ConflictPanel"));
const HistoryPanel = lazy(() => import("./components/HistoryPanel"));
const PeriodEntry = lazy(() => import("./components/PeriodEntry"));
const loadQuiz = () => import("./quiz/Quiz").then((module) => ({ default: module.Quiz }));
const initialQuiz = quizPage() ? loadQuiz() : undefined;
const Quiz = lazy(() => initialQuiz ?? loadQuiz());

function quizPage() {
  const key = location.hash.slice(1);
  return key === "quiz" || key === "daily" || key === "conquest" || key === "survival"
    ? key
    : undefined;
}
export type QuizPage = NonNullable<ReturnType<typeof quizPage>>;

const rankKey = "world-atlas:show-ranks:v1";
function readRankPreference() {
  try {
    return localStorage.getItem(rankKey) !== "false";
  } catch {
    return true;
  }
}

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
  const {
    view,
    country,
    focusId,
    choose,
    travel,
    loading,
    error,
    year,
    war,
    site,
    comparison,
    periodEntry,
    playback,
    chooseWar,
    stop,
    refocus,
    place,
  } = useReader(atlas);
  const [epoch, setEpoch] = useState<EpochTab | undefined>(() =>
    location.pathname.endsWith("/history.html") && !location.hash ? "시대별 지도" : undefined,
  );
  function openEpoch(tab?: EpochTab) {
    playback.pause();
    setEpoch(tab);
  }
  const openHistory = () => openEpoch("시대별 지도");
  const [quiz, setQuiz] = useState<QuizPage | undefined>(quizPage);
  const [conquered, setConquered] = useState(() => readConquest(catalog));
  const [inspected, inspect] = useState<Country>();
  const conquest = quiz === "conquest";
  const [round, setRound] = useState<Round>();
  const activeQuestion = round?.questions[round.index];
  const mapQuiz = !!quiz && activeQuestion?.kind === "map";
  const answered = !!(round && round.answers[round.index]);
  const openQuiz = () => {
    stop();
    history.pushState(null, "", "#quiz");
    setQuiz("quiz");
    setRound(undefined);
  };
  const exit = () => {
    history.replaceState(null, "", readerHash(year, country, war?.id, site?.label, comparison?.id));
    setQuiz(undefined);
    setRound(undefined);
    refocus();
  };
  const pick = useCallback((choice: Guess) => {
    setRound((r) => (r ? answer(r, choice) : r));
  }, []);
  const navigate = (page: QuizPage, next?: Round) => {
    if (location.hash !== "#" + page) history.replaceState(null, "", "#" + page);
    setQuiz(page);
    setRound(next);
    inspect(undefined);
  };

  const [saved, setSaved] = useState(savedCountries);
  const [showRanks, setShowRanks] = useState(readRankPreference);
  function changeRanks(checked: boolean) {
    setShowRanks(checked);
    try {
      localStorage.setItem(rankKey, String(checked));
    } catch {
      setTemporary(true);
    }
  }
  const [sources, setSources] = useState(false);
  const [temporary, setTemporary] = useState(false);

  const result = round?.answers[round.index];
  useEffect(() => {
    if (!result?.correct) return;
    const code = result.question.target.code;
    if (conquered.has(code)) return;
    const next = new Set(conquered);
    for (const other of readConquest(catalog)) next.add(other);
    next.add(code);
    setConquered(next);
    try {
      localStorage.setItem(conquestKey, JSON.stringify([...next].sort()));
    } catch {
      setTemporary(true);
    }
  }, [result, conquered, catalog]);
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === rankKey || event.key === null) setShowRanks(readRankPreference());
      if (event.key === conquestKey || event.key === null) setConquered(readConquest(catalog));
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [catalog]);

  useEffect(() => {
    const pop = () => {
      setEpoch(undefined);
      const page = quizPage();
      setQuiz(page);
      inspect(undefined);
      setRound(undefined);
    };
    window.addEventListener("hashchange", pop);
    return () => window.removeEventListener("hashchange", pop);
  }, [catalog]);

  const title = quiz
    ? { quiz: "세계 퀴즈", conquest: "정복 지도", daily: "오늘의 퀴즈", survival: "서바이벌" }[quiz]
    : (year ? dateLabel(year) + " · " : "") + (war?.title ?? country?.name ?? "세계 지도");
  useEffect(() => {
    document.title = title + " · World Atlas";
  }, [title]);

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
  if (loading && !year && !focusId && !quiz && yearOf(location.hash))
    return (
      <div role="status" className="loading">
        {dateLabel(loading)} 지도 불러오는 중
      </div>
    );
  const clear = () => choose();
  const showSources = () => {
    playback.pause();
    setSources(true);
  };
  return (
    <>
      {quiz ? (
        <header className="playing-header">
          <div>
            <Trophy size={21} />
            {title}
          </div>
          {conquest && (
            <button className="back-to-quiz" onClick={() => navigate("quiz")}>
              퀴즈로
            </button>
          )}
          {round && (
            <span>
              맞힌 문제{" "}
              <b>
                {round.challenge?.kind === "survival"
                  ? round.challenge.score
                  : round.answers.filter((a) => a.correct).length}
              </b>
            </span>
          )}
          <button onClick={exit}>
            <X size={18} />
            나가기
          </button>
        </header>
      ) : (
        <Header
          key={focusId}
          pause={playback.playing ? playback.pause : undefined}
          openQuiz={openQuiz}
          openHistory={openHistory}
          choose={choose}
          catalog={view.catalog}
          home={() => choose(catalog.byCode.get("KOR"))}
          year={year}
          current={country}
          saved={saved.flatMap((id) => catalog.byCode.get(id) ?? [])}
        />
      )}
      <main
        className={
          mapQuiz
            ? "map-quiz"
            : conquest
              ? "conquest"
              : quiz
                ? ""
                : "reader" +
                  (country || war || periodEntry ? " has-entry" : "") +
                  (year ? " historic" : "")
        }
      >
        <MapView
          {...{ clear, focusId, showSources, chooseWar, openHistory }}
          openWars={() => openEpoch("주요 전쟁")}
          war={quiz ? undefined : war}
          site={quiz ? undefined : site}
          atlas={quiz ? atlas : view}
          reader={!quiz}
          playing={playback.playing}
          country={quiz ? (mapQuiz && answered ? activeQuestion.target : undefined) : country}
          quiz={mapQuiz}
          obscured={!!quiz && !conquest && !mapQuiz}
          comparison={quiz ? undefined : comparison}
          region={
            mapQuiz && round ? regionViews[round.continent] : quiz ? undefined : comparison?.region
          }
          conquered={conquest ? conquered : undefined}
          locked={!!quiz && !conquest && (!mapQuiz || answered)}
          choose={conquest ? inspect : mapQuiz ? pick : choose}
        />
        {quiz && (
          <Suspense fallback={null}>
            <Quiz
              {...{ atlas, round, pick, setRound, navigate, exit, conquered, inspected, temporary }}
              page={quiz}
            />
          </Suspense>
        )}
        {!quiz && (
          <Timeline
            playback={playback}
            year={year}
            change={travel}
            loading={loading}
            error={error}
            compare={comparison}
            browse={() => openEpoch("국경 변화")}
            leave={() => choose()}
            open={openHistory}
            war={war?.id}
          />
        )}
        {!quiz && epoch && (
          <Suspense fallback={null}>
            <EpochDialog
              year={year}
              catalog={catalog}
              place={place}
              initial={epoch}
              close={() => openEpoch(undefined)}
              change={travel}
            />
          </Suspense>
        )}
        {!quiz && war && year && (
          <Suspense fallback={null}>
            <ConflictPanel
              key={war.id}
              catalog={view.catalog}
              {...{ war, year, site, chooseWar, choose, clear, travel }}
              browse={() => openEpoch("주요 전쟁")}
            />
          </Suspense>
        )}
        {!quiz && periodEntry && (
          <Suspense fallback={null}>
            <PeriodEntry view={view} clear={clear} />
          </Suspense>
        )}
        {!quiz && !periodEntry && country?.period && (
          <Suspense fallback={null}>
            <HistoryPanel
              catalog={view.catalog}
              contemporaries={view.contemporaries ?? []}
              borders={view.borders}
              key={year + "-" + country.code}
              chooseWar={chooseWar}
              wars={view.conflicts}
              country={country}
              neighbors={view.catalog.neighbors(country)}
              modern={catalog}
              choose={choose}
              clear={clear}
              sources={showSources}
            />
          </Suspense>
        )}
        {!quiz && country && !country.period && (
          <CountryPanel
            key={country.code}
            borders={atlas.borders}
            catalog={catalog}
            country={country}
            choose={choose}
            clear={clear}
            toggle={toggle}
            showRanks={showRanks}
            changeRanks={changeRanks}
            showPast={() => openEpoch("지역별 옛 나라")}
            showSources={showSources}
            saved={saved.includes(country.code)}
            neighbors={catalog.neighbors(country)}
          />
        )}
        <UpdateNotice
          paused={!!quiz || !!epoch || sources || !!loading || playback.playing || temporary}
        />
        {temporary && !quiz && (
          <button className="notice" onClick={() => setTemporary(false)}>
            브라우저 설정으로 이 탭에서만 저장됩니다. ×
          </button>
        )}
        {sources && (
          <Sources country={quiz || year ? undefined : country} close={() => setSources(false)} />
        )}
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
