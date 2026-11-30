import type { AnimationTrack } from "@xtc-toaster/contract";

export class AddAnimationTrackUseCase {
  // a new row goes on top, right under the button; `at` — before that row (a linked one: on top of its group)
  execute(tracks: readonly AnimationTrack[], at = 0): Array<AnimationTrack> {
    return [
      ...tracks.slice(0, at),
      { id: this.nextId(tracks), keys: [] },
      ...tracks.slice(at),
    ];
  }

  // TODO: why next id returns string type, not id?
  // a track id is its handle id, like a layers row
  private nextId(tracks: readonly AnimationTrack[]): string {
    let n = tracks.length + 1;
    while (tracks.some(({ id }) => id === `track-${n}`)) n++;
    return `track-${n}`;
  }
}
