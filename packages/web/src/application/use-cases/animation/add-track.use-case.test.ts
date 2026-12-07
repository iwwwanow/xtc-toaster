import { describe, expect, test } from "bun:test";
import { AddTrackUseCase } from "./add-track.use-case";

const addTrack = new AddTrackUseCase();

describe("addTrack", () => {
  test("a new track goes on top, empty, with an id not in use", () => {
    const added = addTrack.execute(addTrack.execute([]));
    expect(added.map(({ id }) => id)).toEqual(["track-2", "track-1"]);
    expect(added[0]!.keys).toEqual([]);
    const gap = addTrack.execute(added.filter(({ id }) => id !== "track-1"));
    expect(new Set(gap.map(({ id }) => id)).size).toBe(gap.length);
  });

  test("`at` puts it before that track, the rest keep their order", () => {
    const tracks = [
      { id: "track-1", keys: [] },
      { id: "track-2", keys: [] },
    ];
    expect(addTrack.execute(tracks, 1).map(({ id }) => id)).toEqual([
      "track-1",
      "track-3",
      "track-2",
    ]);
  });
});
