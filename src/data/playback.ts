import { borderYears, firstYear, lastYear, type Year } from "./history.ts";

export const speeds = [0.5, 1, 2, 4];

// The same border geometry can cover centuries. Visit each change once,
// even when starting between revisions, then finish on the present-day atlas.
export function nextFrame(year?: Year) {
  if (year === undefined || year === lastYear) return firstYear;
  return borderYears.find((y) => y > year) ?? lastYear;
}

// Only the next frame is prepared. A slow connection lengthens the current
// frame, never queues a burst of overdue steps or skips an intervening map.
export function cueFrame<T>(
  year: Year | undefined,
  speed: number,
  load: (target: Year, signal: AbortSignal) => Promise<T>,
  show: (frame: T) => void,
  fail: () => void,
  waiting: (target: Year) => void,
) {
  const request = new AbortController();
  const target = nextFrame(year);
  const delay = target === firstYear ? 0 : 1000 / speed;
  const slow = setTimeout(() => waiting(target), delay + 400);
  let timer: ReturnType<typeof setTimeout>;
  const ready = new Promise<void>((done) => {
    timer = setTimeout(done, delay);
  });
  const cancel = () => {
    request.abort();
    clearTimeout(slow);
    clearTimeout(timer);
  };
  Promise.all([load(target, request.signal), ready]).then(
    ([frame]) => {
      clearTimeout(slow);
      if (!request.signal.aborted) show(frame);
    },
    () => {
      if (request.signal.aborted) return;
      cancel();
      fail();
    },
  );
  return cancel;
}
