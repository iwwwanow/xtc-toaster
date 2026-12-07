import type { AnimationTrack } from "@xtc-toaster/contract";

// null — the frame is taken by another key of the track: nothing gets overwritten by a typed number
export class MoveKeyUseCase {
  execute(
    tracks: readonly AnimationTrack[],
    id: string,
    from: number,
    to: number,
  ): AnimationTrack[] | null {
    const track = tracks.find((track) => track.id === id);
    if (from !== to && track?.keys.some((key) => key.frame === to)) return null;
    return this.withKeys(tracks, id, (keys) =>
      keys
        .map((key) => (key.frame === from ? { ...key, frame: to } : key))
        .toSorted((a, b) => a.frame - b.frame),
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
