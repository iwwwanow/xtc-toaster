import type { AnimationTrack } from "@xtc-toaster/contract";

export class SetKeyValueUseCase {
  execute(
    tracks: readonly AnimationTrack[],
    id: string,
    frame: number,
    value: number,
  ): AnimationTrack[] {
    return this.withKeys(tracks, id, (keys) =>
      keys.map((key) => (key.frame === frame ? { ...key, value } : key)),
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
