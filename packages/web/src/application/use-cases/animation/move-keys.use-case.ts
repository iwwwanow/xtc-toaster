import type { AnimationTrack } from "@xtc-toaster/contract";
import { MoveKeyUseCase } from "./move-key.use-case";

const moveKey = new MoveKeyUseCase();

// the keys of `ids` on `from` → `to`, together; null — some track has another key on `to`
export class MoveKeysUseCase {
  // TODO: пересмотреть композицию — юс-кейс должен работать только с портом
  execute(
    tracks: readonly AnimationTrack[],
    ids: readonly string[],
    from: number,
    to: number,
  ): AnimationTrack[] | null {
    let moved: AnimationTrack[] | null = [...tracks];
    for (const id of ids) {
      if (
        !moved
          .find((track) => track.id === id)
          ?.keys.some(({ frame }) => frame === from)
      )
        continue;
      moved = moveKey.execute(moved, id, from, to);
      if (!moved) return null;
    }
    return moved;
  }
}
