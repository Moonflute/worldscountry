import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { lastYear, type Year } from "../data/history";
import type { AtlasData } from "../data/load";
import { cueFrame } from "../data/playback";

export function usePlayback(
  modern: AtlasData,
  year: Year | undefined,
  advance: (atlas: AtlasData) => void,
  onError: (message: string) => void,
  onPause: () => void,
) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [waiting, setWaiting] = useState<Year>();
  const cancel = useRef<() => void>(undefined);
  const pause = useCallback(() => {
    cancel.current?.();
    onPause();
    setWaiting(undefined);
    setPlaying(false);
  }, [onPause]);
  const commit = useEffectEvent((frame: AtlasData) => {
    setWaiting(undefined);
    advance(frame);
    if (!frame.year) pause();
  });
  useLayoutEffect(() => {
    if (!playing) return;
    const hash = location.hash;
    let draw = 0;
    const stop = cueFrame(
      year,
      speed,
      async (target, signal) => {
        // Start the clock at commit. Give the map's already-queued draw
        // precedence over decoding the following frame on slower devices.
        if (year) {
          await new Promise<void>((resolve) => {
            draw = requestAnimationFrame(() => resolve());
          });
          signal.throwIfAborted();
        }
        if (target === lastYear) return modern;
        const { fetchEra } = await import("../data/load-era");
        return fetchEra(target, modern, signal);
      },
      (frame) => {
        if (document.hidden || location.hash !== hash) return pause();
        commit(frame);
      },
      () => {
        pause();
        onError("다음 지도를 불러오지 못했습니다. 연결 후 다시 재생해 주세요.");
      },
      setWaiting,
    );
    cancel.current = () => {
      cancelAnimationFrame(draw);
      stop();
    };
    return cancel.current;
  }, [playing, year, speed, modern, pause, onError]);

  useEffect(() => {
    if (!playing) return;
    const visibility = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", pause);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pause);
    };
  }, [playing, pause]);

  return {
    playing,
    speed,
    waiting,
    pause,
    play() {
      onError("");
      setPlaying(true);
    },
    changeSpeed(value: number) {
      if (value === speed) return;
      cancel.current?.();
      setWaiting(undefined);
      setSpeed(value);
    },
  };
}

export type Playback = ReturnType<typeof usePlayback>;
