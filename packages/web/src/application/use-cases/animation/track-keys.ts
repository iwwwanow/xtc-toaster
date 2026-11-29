import {
  valueAtFrame,
  type AnimationTrack,
  type Interpolation,
} from "@xtc-toaster/contract";

// A track's keys: added, removed, changed, moved, and what a new one takes. Pure — session and the node apply the
// result to the node data.

const withKeys = (
  tracks: readonly AnimationTrack[],
  id: string,
  keys: (keys: AnimationTrack["keys"]) => AnimationTrack["keys"],
): AnimationTrack[] =>
  tracks.map((track) =>
    track.id === id ? { ...track, keys: keys(track.keys) } : track,
  );

export const removeTrack = (
  tracks: readonly AnimationTrack[],
  id: string,
): AnimationTrack[] => tracks.filter((track) => track.id !== id);

// keys stay sorted by frame in the file — easier to read; a frame already taken keeps its key
export const addKey = (
  tracks: readonly AnimationTrack[],
  id: string,
  frame: number,
  value: number,
): AnimationTrack[] =>
  withKeys(tracks, id, (keys) =>
    keys.some((key) => key.frame === frame)
      ? keys
      : [...keys, { frame, value }].toSorted((a, b) => a.frame - b.frame),
  );

export const removeKey = (
  tracks: readonly AnimationTrack[],
  id: string,
  frame: number,
): AnimationTrack[] =>
  withKeys(tracks, id, (keys) => keys.filter((key) => key.frame !== frame));

export const setKeyValue = (
  tracks: readonly AnimationTrack[],
  id: string,
  frame: number,
  value: number,
): AnimationTrack[] =>
  withKeys(tracks, id, (keys) =>
    keys.map((key) => (key.frame === frame ? { ...key, value } : key)),
  );

// how a track goes from key to key; linear — the default, the field leaves the track
export const setTrackInterpolation = (
  tracks: readonly AnimationTrack[],
  id: string,
  interpolation: Interpolation,
): AnimationTrack[] =>
  tracks.map((track) => {
    if (track.id !== id) return track;
    const { interpolation: _, ...rest } = track;
    return interpolation === "linear" ? rest : { ...rest, interpolation };
  });

// null — the frame is taken by another key of the track: nothing gets overwritten by a typed number
export const moveKey = (
  tracks: readonly AnimationTrack[],
  id: string,
  from: number,
  to: number,
): AnimationTrack[] | null => {
  const track = tracks.find((track) => track.id === id);
  if (from !== to && track?.keys.some((key) => key.frame === to)) return null;
  return withKeys(tracks, id, (keys) =>
    keys
      .map((key) => (key.frame === from ? { ...key, frame: to } : key))
      .toSorted((a, b) => a.frame - b.frame),
  );
};

// a link into an empty track makes its first key; a track with keys keeps them as they are
export const seedTrack = (
  tracks: readonly AnimationTrack[],
  id: string,
  frame: number,
  value: number,
): AnimationTrack[] =>
  withKeys(tracks, id, (keys) =>
    keys.length === 0 ? [{ frame, value }] : keys,
  );

// what a new key takes: the track's value on that frame, a track without keys — the param's own value
export const keyValueAt = (
  track: AnimationTrack,
  frame: number,
  paramOwn: number | null,
): number | null =>
  valueAtFrame(track.keys, frame, track.interpolation) ?? paramOwn;
