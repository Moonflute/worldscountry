import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import assert from "node:assert/strict";
import { borderYears, firstYear, lastYear } from "../src/data/history.ts";
import { cueFrame, nextFrame, speeds } from "../src/data/playback.ts";

test("playback visits every distinct border interval once and finishes at the present", () => {
  const frames = [nextFrame()];
  while (frames.at(-1) !== lastYear && frames.length <= borderYears.length)
    frames.push(nextFrame(frames.at(-1)));
  assert.deepEqual(frames, [...borderYears, lastYear]);
  assert.equal(nextFrame(lastYear), firstYear);
  assert.equal(nextFrame(-1), 1);
  assert.equal(nextFrame(474), 475);
  assert.equal(nextFrame(475), 476);
  assert.equal(nextFrame(1939), 1940);
  assert.equal(nextFrame(lastYear - 1), lastYear);
});

test("the next map loads immediately, then waits for the selected speed", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const speed of speeds) {
    const shown: number[] = [];
    const requested: number[] = [];
    const stop = cueFrame<number>(
      474,
      speed,
      async (y) => {
        requested.push(y);
        return y;
      },
      (y) => shown.push(y),
      () => assert.fail("load failed"),
      () => assert.fail("unexpected waiting indicator"),
    );
    assert.deepEqual(requested, [475]);
    t.mock.timers.tick(1000 / speed - 1);
    await setImmediate();
    assert.deepEqual(shown, []);
    t.mock.timers.tick(1);
    await setImmediate();
    assert.deepEqual(shown, [475]);
    t.mock.timers.tick(3000);
    assert.deepEqual(requested, [475]);
    stop();
  }
});

test("a slow map never queues catch-up frames or overwrites a pause", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const paused of [true, false]) {
    let resolve!: (year: number) => void;
    const pending = new Promise<number>((done) => {
      resolve = done;
    });
    const shown: number[] = [];
    const waiting: number[] = [];
    let signal: AbortSignal | undefined;
    const stop = cueFrame<number>(
      1937,
      4,
      (_, s) => {
        signal = s;
        return pending;
      },
      (y) => shown.push(y),
      assert.fail,
      (y) => waiting.push(y),
    );
    t.mock.timers.tick(649);
    assert.deepEqual(waiting, []);
    t.mock.timers.tick(4000);
    assert.deepEqual(waiting, [1938]);
    assert.deepEqual(shown, []);
    if (paused) stop();
    assert.equal(signal?.aborted, paused);
    resolve(1938);
    await setImmediate();
    assert.deepEqual(shown, paused ? [] : [1938]);
    stop();
  }
});

test("speed changes cancel ready maps and failed downloads stop without advancing", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const shown: number[] = [];
  const errors: string[] = [];
  const prepare = (speed: number, load: (y: number) => Promise<number>) =>
    cueFrame(
      474,
      speed,
      load,
      (y) => shown.push(y),
      () => errors.push("failed"),
      () => assert.fail(),
    );
  const stop = prepare(0.5, async (y) => y);
  await setImmediate();
  stop();
  prepare(4, async (y) => y);
  t.mock.timers.tick(250);
  await setImmediate();
  assert.deepEqual(shown, [475]);
  prepare(1, async () => {
    throw new Error("offline");
  });
  await setImmediate();
  t.mock.timers.tick(4000);
  await setImmediate();
  assert.deepEqual(errors, ["failed"]);
  assert.deepEqual(shown, [475]);
});
