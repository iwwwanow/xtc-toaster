import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { SetKeyValueUseCase } from "./set-key-value.use-case";

const setKeyValue = new SetKeyValueUseCase();
const track = (): AnimationTrack => ({
  id: "t",
  keys: [
    { frame: 0, value: 0 },
    { frame: 10, value: 10 },
  ],
});

describe("setKeyValue", () => {
  test("only that key changes its value", () => {
    expect(setKeyValue.execute([track()], "t", 10, 5)[0]!.keys).toEqual([
      { frame: 0, value: 0 },
      { frame: 10, value: 5 },
    ]);
  });

  test("a frame no key is on changes nothing", () => {
    expect(setKeyValue.execute([track()], "t", 4, 5)[0]!.keys).toEqual(
      track().keys,
    );
  });
});
