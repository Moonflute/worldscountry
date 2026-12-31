import { useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { number } from "../data/format";
import { Flag } from "../components/Flag";
import type { Answer, Guess, Question } from "./game";
import {
  errorText,
  raw,
  answerRange,
  metricValue,
  metricNames,
  parseEstimate,
  referenceYear,
  percentDifference,
  percentText,
  tolerances,
  units,
  type Metric,
} from "./metrics";

type NumericQuestion = Extract<Question, { kind: "compare" | "estimate" | "rank" }>;
const prompts = {
  population: "인구가 더 많은 나라는?",
  gdp: "명목 GDP가 더 큰 나라는?",
  area: "면적이 더 넓은 나라는?",
};
export function NumericPrompt({
  question,
  answered,
}: {
  question: NumericQuestion;
  answered: boolean;
}) {
  const { kind, metric, target, difficulty } = question;
  const basis = metric === "area" ? "전체 면적" : referenceYear + "년";
  let detail = "";
  if (kind === "rank") {
    detail = "유엔 회원국 " + question.count + "개국 기준";
  } else if (kind === "estimate") {
    detail = "오차 ±" + tolerances[difficulty] + "% 이내면 정답";
  } else if (answered) {
    const other = question.options.find((c) => c !== target)!;
    detail =
      "큰 값 기준 " +
      percentText(percentDifference(metricValue(other, metric), metricValue(target, metric))) +
      " 차이";
  }
  return (
    <>
      <h2>
        {kind === "compare"
          ? prompts[metric]
          : kind === "rank"
            ? metricNames[metric] + (metric === "area" ? "은" : "는") + " 세계 몇 위일까요?"
            : metric === "population"
              ? "인구는 몇 명일까요?"
              : metricNames[metric] + (metric === "area" ? "은" : "는") + " 얼마일까요?"}
      </h2>
      <p className="stat-subtitle">
        {basis}
        {detail && " · " + detail}
      </p>
      {kind !== "compare" && (
        <div className="capital-target numeric-target">
          <Flag country={target} />
          <strong>{target.name}</strong>
        </div>
      )}
    </>
  );
}

export function Estimate({ metric, pick }: { metric: Metric; pick: (guess: Guess) => void }) {
  const [text, setText] = useState("");
  const [power, setPower] = useState<number>(units[metric][0][1]);
  const value = parseEstimate(text, metric, power);
  return (
    <form
      className="estimate"
      onSubmit={(event) => {
        event.preventDefault();
        if (value !== null) pick(value);
      }}
    >
      <div className="value-entry">
        <input
          aria-label={metricNames[metric] + " 예상값"}
          aria-describedby="value-hint"
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          maxLength={24}
          placeholder="숫자 입력"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select aria-label="입력 단위" value={power} onChange={(e) => setPower(Number(e.target.value))}>
          {units[metric].map(([label, n]) => (
            <option value={n} key={n}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <p className="value-hint" id="value-hint" aria-live="polite">
        {value !== null
          ? raw(metric, value)
          : text.trim()
            ? "숫자와 단위를 확인해 주세요."
            : "오른쪽에서 단위를 바꿀 수 있어요."}
      </p>
      <div className="estimate-actions">
        <button type="button" className="pass" onClick={() => pick(null)}>
          모르겠어요
        </button>
        <button type="submit" className="quiz-cta" disabled={value === null}>
          정답 확인
        </button>
      </div>
    </form>
  );
}

export function EstimateResult({ question, result }: { question: NumericQuestion; result: Answer }) {
  const { metric, target } = question;
  const actual = metricValue(target, metric);
  const { estimate, correct } = result;
  // Show both values and the interval on the same scale. Only the display
  // is rounded. Grading uses the original USD, person or km² figure.
  const { divisor, unit, low, high } = answerRange(actual, metric, question.difficulty);
  const display = (n: number) => number(n / divisor) + unit;
  return (
    <div className="estimate-result" role="status">
      <div className={"answer-note " + (correct ? "right" : "wrong")}>
        {correct ? <CircleCheck /> : <CircleX />}
        {estimate === null
          ? "건너뛰었어요"
          : (correct ? "정답이에요!" : "아쉬워요!") +
            " · 오차 " +
            errorText(estimate, actual, question.difficulty)}
      </div>
      <dl>
        {estimate !== null && (
          <div>
            <dt>내 답</dt>
            <dd>{estimate < divisor / 100 ? raw(metric, estimate) : display(estimate)}</dd>
          </div>
        )}
        <div>
          <dt>실제 {metricNames[metric]}</dt>
          <dd>{display(actual)}</dd>
        </div>
      </dl>
      <p>
        정답 범위 {metric !== "population" && "약 "}
        {number(low / divisor)} ~ {display(high)}
      </p>
    </div>
  );
}
