import type { AnimationTrack } from "@xtc-toaster/contract";

// a link into an empty track makes its first key; a track with keys keeps them as they are
export class SeedTrackUseCase {
  execute(
    tracks: readonly AnimationTrack[],
    id: string,
    frame: number,
    value: number,
  ): AnimationTrack[] {
    return this.withKeys(tracks, id, (keys) =>
      keys.length === 0 ? [{ frame, value }] : keys,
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
