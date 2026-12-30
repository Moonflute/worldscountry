import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Country } from "../data/catalog";
import { Flag } from "./Flag";

export function Passport({ country: c, close }: { country: Country; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const fields = [
    ["공식 영문명", c.officialName],
    ["현지 명칭", c.nativeNames.join(" · ")],
    ["국가 코드", [c.iso2, c.code, c.numericCode].filter(Boolean).join(" · ")],
    ["국제전화", c.callingCodes.join(", ")],
    ["도메인", c.domains.join(", ")],
    ["시간대", c.timeZones.join(" · ")],
  ];
  return (
    <dialog
      ref={ref}
      aria-labelledby="country-title"
      onClose={close}
      onClick={(e) => {
        if (e.currentTarget === e.target) ref.current?.close();
      }}
    >
      <article className="passport">
        <button className="round close" aria-label="국기 닫기" onClick={() => ref.current?.close()}>
          <X size={19} />
        </button>
        <h2 id="country-title">{c.name} 국기</h2>
        <Flag country={c} />
        <dl>
          {fields
            .filter(([, value]) => value)
            .map(([key, value]) => (
              <div className="fact" key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
      </article>
    </dialog>
  );
}
