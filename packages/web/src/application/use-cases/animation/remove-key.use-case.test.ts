import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { RemoveKeyUseCase } from "./remove-key.use-case";

const removeKey = new RemoveKeyUseCase();
const track = (): AnimationTrack => ({
  id: "t",
  keys: [
    { frame: 0, value: 0 },
    { frame: 10, value: 10 },
  ],
});

describe("removeKey", () => {
  test("only that key goes", () => {
    expect(removeKey.execute([track()], "t", 0)[0]!.keys).toEqual([
      { frame: 10, value: 10 },
    ]);
  });

  test("a frame no key is on changes nothing", () => {
    expect(removeKey.execute([track()], "t", 4)[0]!.keys).toEqual(
      track().keys,
    );
  });
});
