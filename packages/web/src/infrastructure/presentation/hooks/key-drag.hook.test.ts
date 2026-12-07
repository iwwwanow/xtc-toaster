import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { blockedFrames, dragKeyTo } from "./key-drag.hook";

describe("dragging keys", () => {
  const k = (...frames: number[]) =>
    frames.map((frame) => ({ frame, value: frame }));
  const tracks: AnimationTrack[] = [
    { id: "a", keys: k(0, 10, 20) },
    { id: "b", keys: k(0, 15) },
    { id: "c", keys: k(5) },
  ];

  test("blocked: the other keys of the moved tracks that have a key on the frame", () => {
    expect(
      [...blockedFrames(tracks, ["a"], 10)].toSorted((x, y) => x - y),
    ).toEqual([0, 20]);
    // a group's summary diamond on 0: a and b move, c has no key there — it doesn't block
    expect(
      [...blockedFrames(tracks, ["a", "b", "c"], 0)].toSorted((x, y) => x - y),
    ).toEqual([10, 15, 20]);
  });

  test("a dragged key waits on the last free frame when the pointer is over a taken one, never below 0", () => {
    const blocked = new Set([0, 20]);
    expect(dragKeyTo(blocked, 10, 12)).toBe(12);
    expect(dragKeyTo(blocked, 19, 20)).toBe(19);
    expect(dragKeyTo(blocked, 19, 21)).toBe(21); // past it — free again
    expect(dragKeyTo(new Set(), 2, -3)).toBe(0);
  });
});
