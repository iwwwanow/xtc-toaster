import type { AnimationTrack } from "@xtc-toaster/contract";

// The key selected in the timeline: a track's key on one frame. The selection is ui only — the toast keeps no
// "selected" anywhere.

export type SelectedKey = { track: string; frame: number };

export const selectedTrackOf = (
  tracks: readonly AnimationTrack[],
  selected: SelectedKey | null,
): AnimationTrack | undefined =>
  tracks.find((track) => track.id === selected?.track);

export const selectedKeyOf = (
  track: AnimationTrack | undefined,
  selected: SelectedKey | null,
) => track?.keys.find((key) => key.frame === selected?.frame);

// a typed frame of a selected key: not on another key of its track — a typed number overwrites nothing
export const keyFrameFits = (
  track: AnimationTrack | undefined,
  selected: SelectedKey | null,
  frame: number | null,
): number | null =>
  frame !== null &&
  (frame === selected?.frame ||
    !track?.keys.some((key) => key.frame === frame))
    ? frame
    : null;

// a typed value stops at the bounds of the linked param; an unlinked track has none
export const clampToBounds = (
  value: number,
  bounds: { readonly min: number; readonly max: number } | null,
): number =>
  bounds ? Math.min(bounds.max, Math.max(bounds.min, value)) : value;
