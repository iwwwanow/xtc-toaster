import type { AnimationNode } from "@xtc-toaster/contract";

type AnimationData = AnimationNode["data"];

// the timeline goes as far as the window's end or the last key past it, whichever is later
export class TimelineEndUseCase {
  execute({ start = 0, frames, tracks }: AnimationData): number {
    return Math.max(
      start + frames,
      ...tracks.flatMap(({ keys }) => keys.map(({ frame }) => frame + 1)),
    );
  }
}
