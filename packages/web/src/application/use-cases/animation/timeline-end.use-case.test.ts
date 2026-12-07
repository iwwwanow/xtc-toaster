import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { TimelineEndUseCase } from "./timeline-end.use-case";

const timelineEnd = new TimelineEndUseCase();
const track = (): AnimationTrack => ({
  id: "t",
  keys: [
    { frame: 0, value: 0 },
    { frame: 10, value: 10 },
  ],
});

describe("timelineEnd", () => {
  test("goes to the frames or the last key past them", () => {
    expect(
      timelineEnd.execute({ fps: 24, frames: 48, tracks: [track()] }),
    ).toBe(48);
    expect(timelineEnd.execute({ fps: 24, frames: 5, tracks: [track()] })).toBe(
      11,
    );
    expect(timelineEnd.execute({ fps: 24, frames: 5, tracks: [] })).toBe(5);
    // a window from 20: as far as its end
    expect(
      timelineEnd.execute({ fps: 24, start: 20, frames: 5, tracks: [track()] }),
    ).toBe(25);
  });
});
