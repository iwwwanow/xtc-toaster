import type { AnimationTrack } from "@xtc-toaster/contract";

// keys stay sorted by frame in the file — easier to read; a frame already taken keeps its key
export class AddKeyUseCase {
  execute(
    tracks: readonly AnimationTrack[],
    id: string,
    frame: number,
    value: number,
  ): AnimationTrack[] {
    return this.withKeys(tracks, id, (keys) =>
      keys.some((key) => key.frame === frame)
        ? keys
        : [...keys, { frame, value }].toSorted((a, b) => a.frame - b.frame),
    );
  }

  private withKeys(
    tracks: readonly AnimationTrack[],
    id: string,
    keys: (keys: AnimationTrack["keys"]) => AnimationTrack["keys"],
  ): AnimationTrack[] {
    return tracks.map((track) =>
      track.id === id ? { ...track, keys: keys(track.keys) } : track,
    );
  }
}
