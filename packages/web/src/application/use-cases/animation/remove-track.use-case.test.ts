import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { RemoveTrackUseCase } from "./remove-track.use-case";

const removeTrack = new RemoveTrackUseCase();

describe("removeTrack", () => {
  const tracks: AnimationTrack[] = [
    { id: "track-1", keys: [{ frame: 3, value: 1 }] },
    { id: "track-2", keys: [] },
  ];

  test("the track goes with its keys, the rest keep their order", () => {
    expect(
      removeTrack.execute(tracks, "track-1").map(({ id }) => id),
    ).toEqual(["track-2"]);
  });

  test("an id no track has changes nothing", () => {
    expect(removeTrack.execute(tracks, "track-9")).toEqual(tracks);
  });
});
