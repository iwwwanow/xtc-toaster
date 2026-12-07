import type { AnimationTrack } from "@xtc-toaster/contract";

export class RemoveKeyUseCase {
  execute(
    tracks: readonly AnimationTrack[],
    id: string,
    frame: number,
  ): AnimationTrack[] {
    return this.withKeys(tracks, id, (keys) =>
      keys.filter((key) => key.frame !== frame),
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
