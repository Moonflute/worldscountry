import { useCallback, useEffect, useRef, useState } from "react";
import {
  atLocation,
  conflictId,
  countryId,
  readerHash,
  referenceFor,
  siteLabel,
  yearOf,
  lastYear,
  type Year,
} from "../data/history";
import type { ComparisonView } from "../data/border-time";
import type { AtlasData } from "../data/load";
import type { Country } from "../data/catalog";
import { sitesAt, type War, type WarSite } from "../data/war";
import { usePlayback } from "./usePlayback";

export type Destination = {
  compare?: string;
  war?: string;
  site?: string;
  code?: string;
  hash?: string;
  place?: string;
};
export type Travel = (year?: Year, options?: Destination) => void;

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
  const [comparison, setComparison] = useState<ComparisonView>();
  const [war, setWar] = useState<War>();
  const [site, setSite] = useState<WarSite>();
  const reading = useRef(!!country);
  const [focusId, setFocusId] = useState(0);
  const [loading, setLoading] = useState<Year | undefined>(() => yearOf(location.hash));
  const [error, setError] = useState("");
  const controller = useRef<AbortController>(null);
  const anchor = useRef(country);
  const selected = useRef(country);
  const [periodEntry, setPeriodEntry] = useState(false);
  const playbackHash = useRef<{ hash: string; time: number; pending?: string }>(undefined);
  // A run occupies a single Back entry. At 4x, coalesce address changes to
  // stay below WebKit's history rate limit. Always flush the exact paused year.
  const recordFrame = useCallback((hash?: string) => {
    const prior = playbackHash.current;
    const time = performance.now();
    if (!hash) {
      if (!prior?.pending || location.hash !== prior.hash) return;
      hash = prior.pending;
    } else if (prior?.hash === location.hash && time - prior.time < 400) {
      prior.pending = hash;
      return;
    }
    if (prior?.hash === location.hash) history.replaceState(null, "", hash);
    else history.pushState(null, "", hash);
    playbackHash.current = { hash, time };
  }, []);
  const playback = usePlayback(modern, view.year, advance, setError, recordFrame);
  const { pause } = playback;

  function advance(book: AtlasData) {
    // Keep the size of the map constant, including when the selected place
    // has no recorded polity. Never jump to the default country for an era.
    const hasEntry = !!(country || war || periodEntry);
    if (war || comparison) anchor.current = undefined;
    const match = book.year ? atLocation(book, anchor.current, selected.current) : anchor.current;
    reading.current = !!match;
    selected.current = match;
    setView(book);
    setCountry(match);
    setPeriodEntry(hasEntry && !match);
    setWar(undefined);
    setSite(undefined);
    setComparison(undefined);
    // Leave focusId untouched so the map uses the live, user-controlled camera.
    recordFrame(readerHash(book.year, match));
  }

  const apply = useCallback(
    (
      book: AtlasData,
      c?: Country,
      push = true,
      battle?: War,
      point?: WarSite,
      compare?: ComparisonView,
    ) => {
      pause();
      playbackHash.current = undefined;
      setPeriodEntry(false);
      controller.current?.abort();
      setLoading(undefined);
      setError("");
      reading.current = !!c;
      selected.current = c;
      setView(book);
      setCountry(c);
      setWar(battle);
      setComparison(compare);
      setSite(point);
      setFocusId((n) => n + 1);
      const hash = readerHash(book.year, c, battle?.id, point?.label, compare?.id);
      if (push && location.hash !== hash) history.pushState(null, "", hash);
      if (battle || compare) return;
      if (!c?.period) anchor.current = c;
      else if (
        !c.period.links.includes(anchor.current?.code ?? "") &&
        !c.period.related?.includes(anchor.current?.code ?? "")
      )
        anchor.current = modern.catalog.byCode.get(c.period.related?.[0] ?? c.period.links[0]);
    },
    [modern, pause],
  );
  const travel = useCallback(
    async (year?: Year, { war, site, code, hash, place, compare }: Destination = {}) => {
      pause();
      if (!year || (year === lastYear && !code && !war))
        return apply(modern, hash?.endsWith("-world") ? undefined : anchor.current, !hash);
      controller.current?.abort();
      const req = new AbortController();
      controller.current = req;
      setLoading(year);
      setError("");
      try {
        const [{ fetchEra }, events] = await Promise.all([
          import("../data/load-era"),
          compare ? import("../data/border-time") : undefined,
        ]);
        const next = await fetchEra(year, modern, req.signal);
        if (req.signal.aborted) return;
        const comparison = compare && events?.compareView(next, compare);
        if (comparison) return apply(next, undefined, !hash, undefined, undefined, comparison);
        const battle = next.conflicts?.find((w) => w.id === war);
        if (battle)
          return apply(
            next,
            undefined,
            !hash,
            battle,
            site ? sitesAt(battle, year).find((s) => s.label === site) : undefined,
          );
        const explicit = code && next.catalog.byCode.get(code);
        if (place && modern.catalog.byCode.has(place))
          anchor.current = modern.catalog.byCode.get(place);
        const byPoint = atLocation(next, anchor.current, selected.current);
        const overview = hash?.endsWith("-world") || (!hash && !reading.current && !explicit);
        const focus = referenceFor(year).focus;
        const match = overview
          ? undefined
          : explicit ||
            byPoint ||
            next.catalog.byName(focus) ||
            next.catalog.countries.find((c) => c.period?.change?.base === focus);
        const old = anchor.current;
        apply(next, match, !hash);
        if (!overview && !explicit && !byPoint) anchor.current = old;
      } catch {
        if (req.signal.aborted) return;
        setLoading(undefined);
        setError("역사 지도를 불러오지 못했습니다. 연결 후 다시 선택해 주세요.");
      }
    },
    [modern, apply, pause],
  );
  useEffect(() => {
    const read = () => {
      pause();
      playbackHash.current = undefined;
      const hash = location.hash;
      const year = yearOf(hash);
      if (year)
        void travel(year, {
          hash,
          compare: hash.match(/-border-([a-z0-9-]+)$/)?.[1],
          war: conflictId(hash),
          site: siteLabel(hash),
          code: countryId(hash),
        });
      else if (!["#quiz", "#conquest", "#daily", "#survival"].includes(hash))
        apply(modern, route(), false);
    };
    if (yearOf(location.hash)) read();
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("hashchange", read);
      controller.current?.abort();
    };
  }, [modern, apply, travel, pause]);
  const choose = useCallback(
    (next?: Country) => apply(next?.period || !next ? view : modern, next),
    [view, apply, modern],
  );
  const chooseWar = useCallback(
    (battle: War, point?: WarSite) => apply(view, undefined, true, battle, point),
    [view, apply],
  );
  const stop = () => {
    pause();
    controller.current?.abort();
    setLoading(undefined);
    setError("");
  };
  return {
    view,
    country,
    periodEntry: periodEntry || (playback.playing && !!country?.period),
    playback,
    focusId,
    choose,
    travel,
    war,
    chooseWar,
    comparison,
    site,
    loading,
    error,
    year: view.year,
    stop,
    place: anchor.current?.code,
    refocus: () => setFocusId((n) => n + 1),
  };
}
