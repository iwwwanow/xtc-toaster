import type {
  AnimationTrack,
  Interpolation,
} from "@xtc-toaster/contract";

// how a track goes from key to key; linear — the default, the field leaves the track
export class SetTrackInterpolationUseCase {
  execute(
    tracks: readonly AnimationTrack[],
    id: string,
    interpolation: Interpolation,
  ): AnimationTrack[] {
    return tracks.map((track) => {
      if (track.id !== id) return track;
      const { interpolation: _, ...rest } = track;
      return interpolation === "linear" ? rest : { ...rest, interpolation };
    });
  }
}
