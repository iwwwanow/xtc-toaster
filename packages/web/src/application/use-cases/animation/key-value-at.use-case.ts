import { valueAtFrame } from "@xtc-toaster/contract";
import type { AnimationTrack } from "@xtc-toaster/contract";

// what a new key takes: the track's value on that frame, a track without keys — the param's own value
export class KeyValueAtUseCase {
  execute(
    track: AnimationTrack,
    frame: number,
    paramOwn: number | null,
  ): number | null {
    return valueAtFrame(track.keys, frame, track.interpolation) ?? paramOwn;
  }
}
