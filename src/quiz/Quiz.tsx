import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Flag as FlagIcon,
  Landmark,
  MapPinned,
  RefreshCcw,
  Shuffle,
  Trophy,
  X,
  RotateCcw,
  CircleCheck,
  CircleX,
} from "lucide-react";
import { Flag } from "../components/Flag";
import type { Country } from "../data/catalog";
import { optionText, titles, type Mode, type Round, type Question } from "./game";

interface QuizProps {
  round?: Round;
  start: (mode: Mode, retry?: Question[]) => void;
  pick: (country: Country | null) => void;
  next: () => void;
  exit: () => void;
}
const modes = [
  { mode: "flag", icon: FlagIcon, description: "국기를 보고 나라 이름 고르기" },
  { mode: "capital", icon: Landmark, description: "나라 이름을 보고 수도 고르기" },
  { mode: "map", icon: MapPinned, description: "세계 지도에서 나라를 찾아 누르기" },
] as const;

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
  return (
    <div className="quiz-progress">
      <div className="quiz-kicker">
        <span>{titles[round.questions[round.index].kind]}</span>
        <span>
          <b>{round.index + 1}</b> / {round.questions.length}
        </span>
      </div>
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
    </div>
  );
}

export function Quiz({ round, start, pick, next, exit }: QuizProps) {
  const question = round?.questions[round.index];
  const result = round?.answers[round.index];
  const [showHint, setShowHint] = useState(false);
  const nextButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setShowHint(false);
  }, [question]);
  useEffect(() => {
    if (result) nextButton.current?.focus({ preventScroll: true });
  }, [result]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || !question) return;
      if (
        question.kind === "map" &&
        e.key === "Escape" &&
        !document.querySelector("dialog[open],.settings-menu")
      )
        exit();
      if (result) return;
      if (/^[1-4]$/.test(e.key) && question.kind !== "map") {
        e.preventDefault();
        pick(question.options[Number(e.key) - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exit, pick, result, question]);

  if (!round)
    return (
      <Sheet title="세계 퀴즈" exit={exit}>
        <div className="quiz-heading">
          <span className="quiz-emblem">
            <Trophy size={24} />
          </span>
          <h2>세계 퀴즈</h2>
          <p>한 번에 10문제씩 풀어보세요.</p>
        </div>
        <div className="quiz-modes">
          {modes.map(({ mode, description, icon: Icon }) => (
            <button key={mode} className={"quiz-mode mode-" + mode} onClick={() => start(mode)}>
              <span>
                <Icon />
              </span>
              <span>
                {titles[mode]}
                <small>{description}</small>
              </span>
              <ChevronRight size={18} />
            </button>
          ))}
        </div>
        <button className="quiz-cta" onClick={() => start("mixed")}>
          <Shuffle size={18} />
          섞어서 풀기
        </button>
      </Sheet>
    );

  if (!question) {
    const wrong = round.answers.filter((a) => !a.correct);
    return (
      <Sheet title="퀴즈 결과" exit={exit}>
        <div className="quiz-heading">
          <span className="quiz-emblem">
            <Trophy size={24} />
          </span>
          <h2>퀴즈 결과</h2>
          <p className="quiz-score">
            <b>{round.answers.length - wrong.length}</b> / {round.answers.length}
          </p>
          <p>{wrong.length ? "틀린 문제의 정답을 확인해 보세요." : "모두 맞혔어요!"}</p>
        </div>
        {wrong.length > 0 && (
          <div className="review">
            {wrong.map(({ question: q }) => (
              <div key={q.target.code}>
                <Flag country={q.target} />
                <span>{q.target.name}</span>
                <b>
                  {q.kind === "capital"
                    ? q.target.capitals[0].ko
                    : q.kind === "map"
                      ? q.target.subregion
                      : "국기"}
                </b>
              </div>
            ))}
          </div>
        )}
        {wrong.length > 0 && (
          <button
            className="quiz-cta"
            onClick={() =>
              start(
                round.mode,
                wrong.map((a) => a.question),
              )
            }
          >
            <RotateCcw size={17} />
            틀린 문제 다시 풀기
          </button>
        )}
        <div className="quiz-end">
          <button onClick={() => start(round.mode)}>
            <RefreshCcw size={16} />한 번 더
          </button>
          <button onClick={exit}>지도로 돌아가기</button>
        </div>
      </Sheet>
    );
  }

  const { target, kind } = question;
  const forward = (
    <button className="quiz-cta" ref={nextButton} onClick={next}>
      {round.index + 1 === round.questions.length ? "결과 보기" : "다음 문제"}
      <ArrowRight size={18} />
    </button>
  );
  const message = result && (
    <div className={"answer-note " + (result.correct ? "right" : "wrong")} role="status">
      {result.correct ? (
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
      <div className="choices">
        {question.options.map((c, i) => {
          const state = !result ? "" : c === target ? "right" : c === result.choice ? "wrong" : "quiet";
          return (
            <button key={c.code} className={state} onClick={() => pick(c)} disabled={!!result}>
              <span>{state === "right" ? <Check /> : state === "wrong" ? <X /> : i + 1}</span>
              {optionText(kind, c)}
            </button>
          );
        })}
      </div>
      {result && (
        <div className="choice-feedback">
          {message}
          {forward}
        </div>
      )}
    </Sheet>
  );
}
