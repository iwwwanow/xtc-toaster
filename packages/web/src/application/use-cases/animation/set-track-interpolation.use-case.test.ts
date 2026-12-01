import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { KeyValueAtUseCase } from "./key-value-at.use-case";
import { SetTrackInterpolationUseCase } from "./set-track-interpolation.use-case";

const keyValueAt = new KeyValueAtUseCase();
const setTrackInterpolation = new SetTrackInterpolationUseCase();

describe("setTrackInterpolation", () => {
  test("set on one track; linear takes the field off; keyValueAt follows it", () => {
    const tracks: AnimationTrack[] = [
      {
        id: "t",
        keys: [
          { frame: 0, value: 0 },
          { frame: 10, value: 1 },
        ],
      },
      { id: "u", keys: [] },
    ];
    const eased = setTrackInterpolation.execute(tracks, "t", "ease-in");
    expect(eased[0]).toEqual({ ...tracks[0]!, interpolation: "ease-in" });
    expect(eased[1]).toBe(tracks[1]!);
    expect(keyValueAt.execute(eased[0]!, 5, null)).toBe(0.125);
    expect(setTrackInterpolation.execute(eased, "t", "linear")[0]).toEqual(
      tracks[0]!,
    );
  });
});
