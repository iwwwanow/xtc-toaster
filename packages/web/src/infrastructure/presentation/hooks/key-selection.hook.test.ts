import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import {
  clampToBounds,
  keyFrameFits,
  selectedKeyOf,
  selectedTrackOf,
} from "./key-selection.hook";

describe("the selected key", () => {
  const tracks: AnimationTrack[] = [
    { id: "a", keys: [{ frame: 3, value: 0.5 }, { frame: 8, value: 1 }] },
    { id: "b", keys: [] },
  ];
  const selected = { track: "a", frame: 3 };

  test("the track and the key are looked up by the selection", () => {
    expect(selectedTrackOf(tracks, selected)?.id).toBe("a");
    expect(selectedTrackOf(tracks, null)).toBeUndefined();
    expect(selectedKeyOf(tracks[0], selected)?.frame).toBe(3);
    expect(selectedKeyOf(tracks[0], { track: "a", frame: 4 })).toBeUndefined();
  });

  test("a typed frame is refused on another key of the track, kept on its own", () => {
    expect(keyFrameFits(tracks[0], selected, 3)).toBe(3);
    expect(keyFrameFits(tracks[0], selected, 8)).toBeNull();
    expect(keyFrameFits(tracks[0], selected, 4)).toBe(4);
    expect(keyFrameFits(tracks[0], selected, null)).toBeNull();
    expect(keyFrameFits(undefined, null, 4)).toBe(4);
  });

  test("a typed value is clamped to the param's bounds, or left alone without them", () => {
    expect(clampToBounds(2, { min: 0, max: 1 })).toBe(1);
    expect(clampToBounds(-1, { min: 0, max: 1 })).toBe(0);
    expect(clampToBounds(0.5, { min: 0, max: 1 })).toBe(0.5);
    expect(clampToBounds(42, null)).toBe(42);
  });
});
