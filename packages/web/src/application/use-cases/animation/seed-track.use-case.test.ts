import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { SeedTrackUseCase } from "./seed-track.use-case";

const seedTrack = new SeedTrackUseCase();
const track = (): AnimationTrack => ({
  id: "t",
  keys: [
    { frame: 0, value: 0 },
    { frame: 10, value: 10 },
  ],
});

describe("seedTrack", () => {
  test("a link seeds only an empty track", () => {
    expect(seedTrack.execute([{ id: "t", keys: [] }], "t", 4, 7)[0]!.keys).toEqual(
      [{ frame: 4, value: 7 }],
    );
    expect(seedTrack.execute([track()], "t", 4, 7)[0]!.keys).toEqual(
      track().keys,
    );
  });
});
