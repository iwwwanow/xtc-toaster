import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { MoveKeysUseCase } from "./move-keys.use-case";

const moveKeys = new MoveKeysUseCase();

describe("moveKeys", () => {
  const k = (...frames: number[]) =>
    frames.map((frame) => ({ frame, value: frame }));
  const tracks: AnimationTrack[] = [
    { id: "a", keys: k(0, 10, 20) },
    { id: "b", keys: k(0, 15) },
    { id: "c", keys: k(5) },
  ];

  test("moves every track's key on the frame together, or nothing", () => {
    expect(
      moveKeys
        .execute(tracks, ["a", "b", "c"], 0, 3)!
        .map(({ keys }) => keys.map(({ frame }) => frame)),
    ).toEqual([[3, 10, 20], [3, 15], [5]]);
    expect(moveKeys.execute(tracks, ["a", "b"], 0, 15)).toBeNull(); // b has a key on 15
    // the value goes with the key
    expect(moveKeys.execute(tracks, ["a"], 10, 12)![0]!.keys).toEqual([
      { frame: 0, value: 0 },
      { frame: 12, value: 10 },
      { frame: 20, value: 20 },
    ]);
  });

  test("a track without a key on the frame stays out of the move", () => {
    expect(
      moveKeys
        .execute(tracks, ["a", "c"], 0, 3)!
        .map(({ keys }) => keys.map(({ frame }) => frame)),
    ).toEqual([[3, 10, 20], [0, 15], [5]]);
  });
});
