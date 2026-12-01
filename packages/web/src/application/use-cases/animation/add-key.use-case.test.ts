import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { AddKeyUseCase } from "./add-key.use-case";

const addKey = new AddKeyUseCase();
const track = (): AnimationTrack => ({
  id: "t",
  keys: [
    { frame: 0, value: 0 },
    { frame: 10, value: 10 },
  ],
});

describe("addKey", () => {
  test("added in frame order; a taken frame keeps its key", () => {
    const [added] = addKey.execute([track()], "t", 5, 3);
    expect(added!.keys.map(({ frame }) => frame)).toEqual([0, 5, 10]);
    expect(addKey.execute([track()], "t", 10, 99)[0]!.keys.at(-1)).toEqual({
      frame: 10,
      value: 10,
    });
  });

  test("the other tracks stay as they are", () => {
    const other: AnimationTrack = { id: "u", keys: [] };
    const tracks = addKey.execute([track(), other], "t", 5, 3);
    expect(tracks[1]).toBe(other);
  });
});
