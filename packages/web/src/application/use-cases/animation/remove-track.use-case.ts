import type { AnimationTrack } from "@xtc-toaster/contract";

// a track goes away with its keys; its link — a separate write, the node's edges
export class RemoveTrackUseCase {
  execute(
    tracks: readonly AnimationTrack[],
    id: string,
  ): AnimationTrack[] {
    return tracks.filter((track) => track.id !== id);
  }
}
