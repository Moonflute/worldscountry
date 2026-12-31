import { ArrowUpRight } from "lucide-react";
import bibliography from "../../scripts/history/references.json" with { type: "json" };
const books: Record<string, string[]> = bibliography;

export function Bibliography({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <section className="bibliography">
      <h2>사료와 참고 자료</h2>
      {[...new Set(ids)].map((id) => {
        const [title, url, kind] = books[id];
        return (
          <a key={id} href={url} target="_blank" rel="noreferrer">
            <small>{kind}</small>
            <span>{title}</span>
            <ArrowUpRight size={15} aria-hidden />
          </a>
        );
      })}
    </section>
  );
}
