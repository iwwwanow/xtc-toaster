import { timelineWindow } from "@xtc-toaster/contract";
import type { AnimationNode } from "@xtc-toaster/contract";

// The playhead and the transport: where it stands, the frame after it, the nearest key either way.

type AnimationData = AnimationNode["data"];

// the timeline's window (19.11): `start` / `frames` of the animation node
type Window = Pick<AnimationData, "start" | "frames">;

// blender's jump to keyframe: the nearest key of any track before / after the frame, inside the window (the playhead
// stays in it); null — none that way
const renderedKeyFrames = (
  data: Window & Pick<AnimationData, "tracks">,
): number[] => {
  const { first, last } = timelineWindow(data);
  return [
    ...new Set(
      data.tracks.flatMap(({ keys }) => keys.map(({ frame }) => frame)),
    ),
  ].filter((frame) => frame >= first && frame <= last);
};

export const prevKeyFrame = (
  data: Window & Pick<AnimationData, "tracks">,
  frame: number,
): number | null => {
  const before = renderedKeyFrames(data).filter((key) => key < frame);
  return before.length > 0 ? Math.max(...before) : null;
};

export const nextKeyFrame = (
  data: Window & Pick<AnimationData, "tracks">,
  frame: number,
): number | null => {
  const after = renderedKeyFrames(data).filter((key) => key > frame);
  return after.length > 0 ? Math.min(...after) : null;
};

// the playhead stays in the window
export const clampPlayhead = (frame: number, window: Window): number => {
  const { first, last } = timelineWindow(window);
  return Math.max(first, Math.min(last, frame));
};

// what a move of the playhead needs of the store
type Playback = { stop(): void; setPlayhead(frame: number): void };

// a move of the playhead: play stops and the playhead stays in the window; nowhere to go (null, or a move is not
// allowed) — nothing happens
export const movePlayhead = (
  playback: Playback,
  data: Window,
  frame: number | null,
  canMove: boolean,
): void => {
  if (frame === null || !canMove) return;
  playback.stop();
  playback.setPlayhead(clampPlayhead(frame, data));
};

// play: the frame after this one, the window's last goes back to its first
export const nextFrame = (frame: number, window: Window): number => {
  const { first, last } = timelineWindow(window);
  const at = clampPlayhead(frame, window);
  return at === last ? first : at + 1;
};

// a new window from its first and last frame, both included; a start of 0 leaves the toast (the field would keep it,
// `setNodeData` merges) — the caller drops the old `start` itself
export const windowFrom = (
  first: number,
  last: number,
): Pick<AnimationData, "start" | "frames"> => ({
  ...(first > 0 && { start: first }),
  frames: last - first + 1,
});
