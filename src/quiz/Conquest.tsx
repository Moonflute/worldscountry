import { ChevronRight, FlagTriangleRight, Play, Trophy } from "lucide-react";
import type { Country } from "../data/catalog";
import { Flag } from "../components/Flag";

interface Progress {
  count: number;
  total: number;
}

export function ConquestLink({ count, total, open }: Progress & { open: () => void }) {
  return (
    <button className="conquest-link" onClick={open}>
      <FlagTriangleRight size={19} />
      정복 지도
      <span>
        {count} / {total}개국
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

interface DockProps {
  conquered: ReadonlySet<string>;
  total: number;
  inspected?: Country;
  temporary: boolean;
  play: () => void;
}

export function ConquestDock({ conquered, total, inspected, temporary, play }: DockProps) {
  const count = conquered.size;
  const complete = count === total;
  const captured = inspected && conquered.has(inspected.code);
  return (
    <section className="conquest-dock" aria-label="정복 현황">
      <div className="conquest-meter">
        <div>
          <strong>
            {count} <span>/ {total}개국</span>
          </strong>
          <span>{complete ? "세계 정복 완료" : total - count + "개국 남음"}</span>
        </div>
        <progress value={count} max={total} aria-label="정복한 나라 수" />
      </div>
      <div className="conquest-info">
        <div className="conquest-legend">
          <span>정복</span>
          <span>미정복</span>
          <span>출제 제외</span>
        </div>
        <p aria-live="polite">
          {inspected ? (
            <>
              <Flag country={inspected} />
              {inspected.name} · {!inspected.unMember ? "출제 제외" : captured ? "정복 완료" : "미정복"}
            </>
          ) : temporary ? (
            "이 탭에서만 정복 상태가 유지돼요."
          ) : (
            "퀴즈에서 맞힌 나라가 초록색으로 채워져요."
          )}
        </p>
      </div>
      <button className="quiz-cta" onClick={play}>
        {complete ? (
          <>
            <Trophy size={18} />
            다른 퀴즈
          </>
        ) : (
          <>
            <Play size={17} fill="currentColor" />
            남은 나라 도전
          </>
        )}
      </button>
    </section>
  );
}
