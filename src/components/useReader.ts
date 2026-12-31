import { useCallback, useEffect, useRef, useState } from "react";
import { eras, yearKey, atLocation, yearOf, type Year } from "../data/history";
import type { AtlasData } from "../data/load";
import type { Country } from "../data/catalog";

// Keep one geographic reference while switching centuries. A present-day
// reference point may fall outside every named historical region.
export function useReader(modern: AtlasData) {
  const route = () =>
    location.hash.toLowerCase() === "#world"
      ? undefined
      : (modern.catalog.byCode.get(location.hash.slice(1).toUpperCase()) ??
        modern.catalog.byCode.get("KOR"));
  const [view, setView] = useState(modern);
  const [country, setCountry] = useState(route);
  const reading = useRef(!!country);
  const [focusId, setFocusId] = useState(0);
  const [loading, setLoading] = useState<Year | undefined>(() => yearOf(location.hash));
  const [error, setError] = useState("");
  const controller = useRef<AbortController>(null);
  const anchor = useRef(country);
  const apply = useCallback(
    (book: AtlasData, c?: Country, push = true) => {
      controller.current?.abort();
      setLoading(undefined);
      setError("");
      reading.current = !!c;
      setView(book);
      setCountry(c);
      setFocusId((n) => n + 1);
      const hash = "#" + (c?.code ?? (book.year ? yearKey(book.year) + "-world" : "world"));
      if (push && location.hash !== hash) history.pushState(null, "", hash);
      if (!c?.period) anchor.current = c;
      else if (!c.period.links.includes(anchor.current?.code ?? ""))
        anchor.current = modern.catalog.byCode.get(c.period.links[0]);
    },
    [modern],
  );
  const travel = useCallback(
    async (year?: Year, hash?: string) => {
      if (!year) return apply(modern, anchor.current);
      controller.current?.abort();
      const req = new AbortController();
      controller.current = req;
      setLoading(year);
      setError("");
      try {
        const { fetchEra } = await import("../data/load-era");
        const next = await fetchEra(year, modern, req.signal);
        if (req.signal.aborted) return;
        const explicit = hash?.startsWith("#H") ? next.catalog.byCode.get(hash.slice(1)) : undefined;
        const byPoint = atLocation(next, anchor.current);
        const overview = hash?.endsWith("-world") || (!hash && !reading.current);
        const focus = eras.find((e) => e.year === year)!.focus;
        const match = overview ? undefined : (explicit ?? byPoint ?? next.catalog.byName(focus));
        const old = anchor.current;
        apply(next, match, !hash);
        if (!overview && !explicit && !byPoint) anchor.current = old;
      } catch {
        if (req.signal.aborted) return;
        setLoading(undefined);
        setError("역사 지도를 불러오지 못했습니다. 연결 후 다시 선택해 주세요.");
      }
    },
    [modern, apply],
  );
  useEffect(() => {
    const read = () => {
      const year = yearOf(location.hash);
      if (year) void travel(year, location.hash);
      else if (!["#quiz", "#conquest", "#daily", "#survival"].includes(location.hash))
        apply(modern, route(), false);
    };
    if (yearOf(location.hash)) read();
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("hashchange", read);
      controller.current?.abort();
    };
  }, [modern, apply, travel]);
  const choose = useCallback(
    (next?: Country) => apply(next?.period || !next ? view : modern, next),
    [view, apply, modern],
  );
  const stop = () => {
    controller.current?.abort();
    setLoading(undefined);
    setError("");
  };
  const year = view.year as Year | undefined;
  return {
    view,
    country,
    focusId,
    choose,
    travel,
    loading,
    error,
    year,
    stop,
    refocus: () => setFocusId((n) => n + 1),
  };
}
