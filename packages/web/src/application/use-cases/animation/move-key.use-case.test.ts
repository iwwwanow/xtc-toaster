import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { MoveKeyUseCase } from "./move-key.use-case";

const moveKey = new MoveKeyUseCase();
const track = (): AnimationTrack => ({
  id: "t",
  keys: [
    { frame: 0, value: 0 },
    { frame: 10, value: 10 },
  ],
});

describe("moveKey", () => {
  test("moved to a free frame; a taken one refuses, its own one is fine", () => {
    expect(moveKey.execute([track()], "t", 10, 3)![0]!.keys).toEqual([
      { frame: 0, value: 0 },
      { frame: 3, value: 10 },
    ]);
    expect(moveKey.execute([track()], "t", 10, 0)).toBeNull();
    expect(moveKey.execute([track()], "t", 10, 10)![0]!.keys).toEqual(
      track().keys,
    );
  });

  test("the value goes with the key, the keys stay in frame order", () => {
    expect(moveKey.execute([track()], "t", 0, 5)![0]!.keys).toEqual([
      { frame: 5, value: 0 },
      { frame: 10, value: 10 },
    ]);
  });
});
