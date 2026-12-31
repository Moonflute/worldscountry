import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

// Never activate an update while the user is answering a question.
// Only the tab that explicitly requests it should reload.
export function UpdateNotice({ paused }: { paused: boolean }) {
  const [waiting, setWaiting] = useState<ServiceWorker>();
  const [applying, setApplying] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const manager = navigator.serviceWorker;
    const abort = new AbortController();
    const { signal } = abort;
    const register = async () => {
      try {
        const registration = await manager.register("./sw.js", { scope: "./", updateViaCache: "none" });
        if (signal.aborted) return;
        const ready = () => {
          if (registration.waiting && manager.controller) setWaiting(registration.waiting);
        };
        const watch = () => {
          registration.installing?.addEventListener("statechange", ready, { signal });
          ready();
        };
        watch();
        registration.addEventListener("updatefound", watch, { signal });
        manager.addEventListener("controllerchange", () => setWaiting(undefined), { signal });
      } catch {
        // Storage and worker restrictions should leave the online app usable.
      }
    };
    if (document.readyState === "complete") void register();
    else window.addEventListener("load", register, { once: true, signal });
    return () => abort.abort();
  }, []);
  useEffect(() => {
    if (!applying || paused) return;
    if (!waiting) {
      location.reload();
      return;
    }
    waiting.postMessage("apply-update");
  }, [applying, waiting, paused]);

  if (paused || !waiting) return null;
  return (
    <aside className="release" role="status">
      <button onClick={() => setApplying(true)} disabled={applying}>
        <RefreshCw size={15} />
        {applying ? "업데이트 적용 중" : "새 버전으로 열기"}
      </button>
      <button aria-label="업데이트 안내 닫기" onClick={() => setWaiting(undefined)} disabled={applying}>
        <X size={16} />
      </button>
    </aside>
  );
}
