import { describe, expect, test } from "bun:test";
import {
  clampPlayhead,
  movePlayhead,
  nextFrame,
  nextKeyFrame,
  prevKeyFrame,
  windowFrom,
} from "./timeline.hook";

describe("the playhead", () => {
  test("stays in the window", () => {
    expect(clampPlayhead(100, { frames: 48 })).toBe(47);
    expect(clampPlayhead(-1, { frames: 48 })).toBe(0);
    expect(clampPlayhead(3, { frames: 48 })).toBe(3);
    expect(clampPlayhead(3, { start: 23, frames: 25 })).toBe(23);
    expect(clampPlayhead(60, { start: 23, frames: 25 })).toBe(47);
  });

  test("next frame: one on, the window's last back to its first, a playhead outside from the nearest end", () => {
    expect(nextFrame(0, { frames: 48 })).toBe(1);
    expect(nextFrame(47, { frames: 48 })).toBe(0);
    expect(nextFrame(100, { frames: 48 })).toBe(0);
    expect(nextFrame(0, { frames: 1 })).toBe(0);
    expect(nextFrame(47, { start: 23, frames: 25 })).toBe(23);
    expect(nextFrame(30, { start: 23, frames: 25 })).toBe(31);
  });

  test("a window from its first and last frame: both included, a start of 0 leaves the toast", () => {
    expect(windowFrom(0, 23)).toEqual({ frames: 24 });
    expect(windowFrom(3, 12)).toEqual({ start: 3, frames: 10 });
    expect(windowFrom(7, 7)).toEqual({ start: 7, frames: 1 });
  });

  test("a move stops play, clamps to the window, and does nothing without a frame or permission", () => {
    const calls: string[] = [];
    const playback = {
      stop: () => calls.push("stop"),
      setPlayhead: (frame: number) => calls.push(`frame ${frame}`),
    };
    movePlayhead(playback, { frames: 48 }, 100, true);
    expect(calls).toEqual(["stop", "frame 47"]);
    movePlayhead(playback, { frames: 48 }, null, true);
    movePlayhead(playback, { frames: 48 }, 3, false);
    expect(calls).toEqual(["stop", "frame 47"]);
  });
});

describe("jump to keyframe", () => {
  test("the nearest key of any track, only among the rendered frames", () => {
    const data = {
      frames: 20,
      tracks: [
        {
          id: "a",
          keys: [
            { frame: 0, value: 0 },
            { frame: 10, value: 1 },
          ],
        },
        {
          id: "b",
          keys: [
            { frame: 4, value: 0 },
            { frame: 30, value: 1 },
          ],
        },
      ],
    };
    expect(nextKeyFrame(data, 0)).toBe(4);
    expect(nextKeyFrame(data, 4)).toBe(10);
    expect(nextKeyFrame(data, 10)).toBeNull(); // 30 is past the rendered frames
    expect(prevKeyFrame(data, 10)).toBe(4);
    expect(prevKeyFrame(data, 7)).toBe(4);
    expect(prevKeyFrame(data, 0)).toBeNull();
    // a window 4–20: the key on 0 is before it
    expect(prevKeyFrame({ ...data, start: 4, frames: 17 }, 10)).toBe(4);
    expect(prevKeyFrame({ ...data, start: 4, frames: 17 }, 4)).toBeNull();
  });
});
