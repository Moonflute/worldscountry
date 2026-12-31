import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Heart,
  CalendarDays,
  Check,
  RefreshCcw,
  Trophy,
  X,
  RotateCcw,
  CircleCheck,
  CircleX,
} from "lucide-react";
import "./quiz.css";
import type { QuizPage } from "../main";
import { Flag } from "../components/Flag";
import type { AtlasData, Borders } from "../data/load";
import type { Country } from "../data/catalog";
import {
  defaults,
  newRound,
  optionText,
  retryMistakes,
  titles,
  type Guess,
  type Mode,
  type Round,
  type Question,
} from "./game";
import {
  dailyRound,
  dayLabel,
  maxLives,
  survivalRound,
  remainingRound,
  nextQuestion,
} from "./challenges";
import { ConquestDock, ConquestLink } from "./Conquest";
import { Menu } from "./Menu";
import { Estimate, EstimateResult, NumericPrompt } from "./Numbers";
import { metricNames, valueLabel } from "./metrics";
import { silhouette } from "./silhouette";

interface QuizProps {
  atlas: AtlasData;
  round?: Round;
  setRound: (round?: Round) => void;
  pick: (choice: Guess) => void;
  page: QuizPage;
  navigate: (page: QuizPage, round?: Round) => void;
  conquered: ReadonlySet<string>;
  temporary: boolean;
  inspected?: Country;
  exit: () => void;
}

function Outline({ country, borders }: { country: Country; borders: Borders }) {
  const path = useMemo(() => silhouette(borders, country), [borders, country]);
  return (
    <svg className="shape-question" viewBox="0 0 312 176" role="img" aria-label="문제 나라의 윤곽">
      <path d={path} fillRule="evenodd" strokeLinejoin="round" />
    </svg>
  );
}

function reviewText(q: Question) {
  if (q.kind === "rank") return "세계 " + q.rank + "위";
  if (q.kind === "capital") return q.target.capitals[0].ko;
  if (q.kind === "map") return q.target.subregion;
  if (q.kind === "flag") return "국기";
  if ("metric" in q) return valueLabel(q.metric, q.target);
  return "나라 모양";
}

function Sheet({ exit, children, title }: { exit: () => void; children: ReactNode; title: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog className="quiz-sheet" aria-label={title} ref={ref} onCancel={exit}>
      <div className="quiz-content">
        <button className="round close" aria-label="퀴즈 나가기" title="퀴즈 나가기" onClick={exit}>
          <X size={19} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

function Progress({ round }: { round: Round }) {
  const question = round.questions[round.index];
  const difficulty = "difficulty" in question ? question.difficulty : round.difficulty;
  const game = round.challenge;
  return (
    <div className="quiz-progress">
      {game?.kind === "daily" && (
        <div className="daily-badge">
          <CalendarDays size={15} />
          오늘의 퀴즈 · {dayLabel(game.day)}
        </div>
      )}
      {game?.kind === "survival" && (
        <div className="life-bar">
          <span>서바이벌 · {game.score}개 정답</span>
          <span role="img" aria-label={"남은 목숨 " + game.lives + "개"}>
            {Array.from({ length: maxLives }, (_, i) => (
              <Heart
                key={i}
                size={17}
                fill={i < game.lives ? "currentColor" : "none"}
                className={i < game.lives ? "" : "lost"}
              />
            ))}
          </span>
        </div>
      )}
      <div className="quiz-kicker">
        <span>
          {titles[question.kind]}
          {round.continent !== "전 세계" && <small> · {round.continent}</small>}
          {difficulty !== "전체" && <small> · {difficulty}</small>}
        </span>
        <span>
          {game?.kind === "survival" ? (
            <b>{game.score + maxLives - game.lives + (round.answers[round.index] ? 0 : 1)}번째</b>
          ) : (
            <>
              <b>{round.index + 1}</b> / {round.questions.length}
            </>
          )}
        </span>
      </div>
      {game?.kind !== "survival" && (
        <div className="quiz-steps" aria-hidden>
          {round.questions.map((_, i) => (
            <i
              key={i}
              className={
                round.answers[i]
                  ? round.answers[i].correct
                    ? "right"
                    : "wrong"
                  : round.index === i
                    ? "current"
                    : ""
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function Quiz({
  atlas,
  round,
  setRound,
  pick,
  page,
  navigate,
  conquered,
  temporary,
  inspected,
  exit,
}: QuizProps) {
  const [settings, change] = useState(defaults);
  const countries = atlas.catalog.countries;
  const total = useMemo(() => countries.filter((c) => c.unMember).length, [countries]);
  const openMap = () => navigate("conquest");
  const playRemaining = () =>
    conquered.size === total
      ? navigate("quiz")
      : navigate("quiz", remainingRound(countries, conquered));
  const start = (mode: Mode | "daily" | "survival" | "conquest") => {
    if (mode === "conquest") return openMap();
    if (mode === "daily") return navigate("daily", dailyRound(countries));
    if (mode === "survival") return navigate("survival", survivalRound(countries, settings));
    navigate("quiz", newRound(countries, mode, settings));
  };
  useEffect(() => {
    if (round) return;
    if (page === "daily") setRound(dailyRound(countries));
    else if (page === "survival") setRound(survivalRound(countries));
  }, [page, countries, round, setRound]);
  const question = round?.questions[round.index];
  const result = round?.answers[round.index];
  const [showHint, setShowHint] = useState(false);
  const nextButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setShowHint(false);
  }, [question]);
  useEffect(() => {
    if (result) nextButton.current?.focus();
  }, [result]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
      if (e.key === "Escape") {
        if (document.querySelector("dialog[open],.settings-menu")) return;
        e.preventDefault();
        if (page === "conquest") navigate("quiz");
        else if (question?.kind === "map") exit();
        return;
      }
      if (!question || result || e.isComposing) return;
      const choice = (question.kind === "rank" ? question.ranks : question.options)[Number(e.key) - 1];
      if (choice && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        pick(choice);
      }
    };
    // Check overlays before their own Escape handlers dismiss them.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [exit, pick, result, question, page, navigate]);

  if (page === "conquest")
    return <ConquestDock {...{ conquered, total, inspected, temporary }} play={playRemaining} />;
  if (!round && page !== "quiz") return null;
  if (!round)
    return (
      <Sheet title="세계 퀴즈" exit={exit}>
        <Menu {...{ settings, change, start, countries, total }} captured={conquered.size} />
      </Sheet>
    );

  const game = round.challenge;
  const survival = game?.kind === "survival" ? game : undefined;
  const next = () => setRound(nextQuestion(round, countries));
  if (!question) {
    const wrong = survival ? [] : round.answers.filter((a) => !a.correct);
    const replay = () => {
      if (game?.kind === "remaining") return playRemaining();
      start(game?.kind ?? round.mode);
    };
    return (
      <Sheet title="퀴즈 결과" exit={exit}>
        <div className="quiz-heading">
          <span className="quiz-emblem">
            <Trophy size={24} />
          </span>
          <h2>
            {survival ? "서바이벌 종료" : game?.kind === "daily" ? "오늘의 퀴즈 결과" : "퀴즈 결과"}
          </h2>
          {survival ? (
            <>
              <p className="quiz-score">
                <b>{survival.score}</b>개 정답
              </p>
              <p>
                목숨 {maxLives}개로 총 {survival.score + maxLives}문제를 풀었어요.
              </p>
            </>
          ) : (
            <>
              <p className="quiz-score">
                <b>{round.answers.length - wrong.length}</b> / {round.answers.length}
              </p>
              <p>
                {game?.kind === "daily"
                  ? dayLabel(game.day) + " · 매일 한국 시간 자정에 새 문제"
                  : wrong.length
                    ? "틀린 문제의 정답을 확인해 보세요."
                    : "모두 맞혔어요!"}
              </p>
            </>
          )}
        </div>
        {wrong.length > 0 && (
          <div className="review">
            {wrong.map(({ question: q }) => (
              <div key={q.target.code}>
                <Flag country={q.target} />
                <span>
                  {q.target.name}
                  {"metric" in q && (
                    <small>
                      {metricNames[q.metric]} ·{" "}
                      {q.kind === "compare"
                        ? "vs " + q.options.find((c) => c !== q.target)?.name
                        : titles[q.kind]}
                    </small>
                  )}
                </span>
                <b>{reviewText(q)}</b>
              </div>
            ))}
          </div>
        )}
        <ConquestLink count={conquered.size} total={total} open={openMap} />
        {wrong.length > 0 && (
          <button className="quiz-cta" onClick={() => navigate("quiz", retryMistakes(round))}>
            <RotateCcw size={17} />
            틀린 문제 다시 풀기
          </button>
        )}
        <div className="quiz-end">
          {!(game?.kind === "remaining" && conquered.size === total) && (
            <button onClick={replay}>
              <RefreshCcw size={16} />
              {game?.kind === "remaining" ? "계속 정복하기" : "한 번 더"}
            </button>
          )}
          <button onClick={() => navigate("quiz")}>다른 퀴즈</button>
        </div>
      </Sheet>
    );
  }

  const { target, kind } = question;
  const forward = (
    <button className="quiz-cta" ref={nextButton} onClick={next}>
      {(survival ? survival.lives === 0 : round.index + 1 === round.questions.length)
        ? "결과 보기"
        : "다음 문제"}
      <ArrowRight size={18} />
    </button>
  );
  const message = result && (
    <div className={"answer-note " + (result.correct ? "right" : "wrong")} role="status">
      {kind === "rank" ? (
        <>
          {result.correct ? <CircleCheck /> : <CircleX />}
          <span>
            {result.correct ? "정답이에요! " : "정답은 "}세계 {question.rank}위입니다.
            <small>
              {metricNames[question.metric]} · {valueLabel(question.metric, target)}
            </small>
          </span>
        </>
      ) : result.correct ? (
        <>
          <CircleCheck />
          정답이에요!
        </>
      ) : (
        <>
          <CircleX />
          <span>
            {kind === "map" && result.choice && <small>선택한 나라 · {result.choice.name}</small>}정답은{" "}
            {optionText(kind, target)}입니다.
          </span>
        </>
      )}
    </div>
  );
  if (kind === "map")
    return (
      <div className="quiz-dock" aria-label="지도에서 찾기">
        <div className="map-task">
          <Progress round={round} />
          {!result ? (
            <h2>
              <strong>{target.name}</strong>
              {(target.name.charCodeAt(target.name.length - 1) - 0xac00) % 28 ? "을" : "를"} 찾아보세요
            </h2>
          ) : (
            message
          )}
          {showHint && !result && (
            <p className="hint-text">
              {target.region} · {target.subregion}
            </p>
          )}
        </div>
        {result ? (
          forward
        ) : (
          <div className="map-actions">
            <button onClick={() => setShowHint(!showHint)}>{showHint ? "힌트 닫기" : "힌트"}</button>
            <button onClick={() => pick(null)}>모르겠어요</button>
          </div>
        )}
      </div>
    );

  return (
    <Sheet title={titles[kind]} exit={exit}>
      <Progress round={round} />
      <div className="quiz-question">
        {kind === "flag" ? (
          <>
            <h2>어느 나라의 국기일까요?</h2>
            <img
              className="question-flag"
              key={target.code}
              src={import.meta.env.BASE_URL + target.flag.svg}
              alt="문제 국기"
            />
          </>
        ) : kind === "shape" ? (
          <>
            <h2>어느 나라의 모양일까요?</h2>
            <Outline country={target} borders={atlas.borders} />
          </>
        ) : "metric" in question ? (
          <NumericPrompt question={question} answered={!!result} />
        ) : (
          <>
            <h2>이 나라의 수도는 어디일까요?</h2>
            <div className="capital-target">
              <Flag country={target} />
              <strong>{target.name}</strong>
            </div>
          </>
        )}
      </div>
      {kind === "estimate" ? (
        result ? (
          <EstimateResult question={question} result={result} />
        ) : (
          <Estimate key={round.index} metric={question.metric} pick={pick} />
        )
      ) : (
        <div className={"choices" + (kind === "compare" ? " comparison" : "")}>
          {(kind === "rank" ? question.ranks : question.options).map((choice, i) => {
            const state = !result
              ? ""
              : choice === (kind === "rank" ? question.rank : target)
                ? "right"
                : choice === (kind === "rank" ? result.estimate : result.choice)
                  ? "wrong"
                  : "quiet";
            return (
              <button
                key={typeof choice === "number" ? choice : choice.code}
                className={state}
                onClick={() => pick(choice)}
                disabled={!!result}
              >
                <span>{state === "right" ? <Check /> : state === "wrong" ? <X /> : i + 1}</span>
                {typeof choice === "number" ? (
                  choice + "위"
                ) : (
                  <>
                    {kind === "compare" && <Flag country={choice} />}
                    {optionText(kind, choice)}
                    {kind === "compare" && result && (
                      <strong>{valueLabel(question.metric, choice)}</strong>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
      {result && (
        <div className="choice-feedback">
          {kind !== "estimate" && message}
          {forward}
        </div>
      )}
    </Sheet>
  );
}
