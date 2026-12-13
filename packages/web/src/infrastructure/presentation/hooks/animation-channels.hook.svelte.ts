import type { AnimationTrack, Interpolation } from "@xtc-toaster/contract";
import {
  AddKeyUseCase,
  AddTrackUseCase,
  KeyValueAtUseCase,
  MoveRowUseCase,
  SetTrackInterpolationUseCase,
  trackLink,
} from "web/application";
import { getEditorSession } from "../state";
import type { ViewNodeOf } from "../state";
import type { SelectedKey } from "./key-selection.hook";
import { RowDrag } from "./row-drag.hook.svelte";
import type { TrackGroup } from "./track-groups.hook";

type Data = ViewNodeOf<"animation">["data"];

// what the channels need of the node they are drawn in: the toast's data and its writer, the groups and the bound
// selection (both shared with the timeline), the remeasure of the node's handles
interface ChannelsProps {
  id: () => string;
  data: () => Data;
  groups: () => TrackGroup[];
  collapsed: () => { has(group: string): boolean };
  toggleGroup: (group: string) => void;
  setData: (next: Partial<Data>) => void;
  remeasure: () => void;
  selected: () => SelectedKey | null;
  select: (next: SelectedKey | null) => void;
}

// The channels: one row a track, grouped by the node it animates. Editing a track (its curve, a key, the row's order)
// is a rule of the toast; collapsing a group is ui only. `useAnimationChannels(props)` returns the one instance the
// markup reads.
export const useAnimationChannels = (props: ChannelsProps): Channels => new Channels(props);

class Channels {
  readonly drag: RowDrag;

  readonly #props: ChannelsProps;
  readonly #session = getEditorSession();
  readonly #addKey = new AddKeyUseCase();
  readonly #addTrack = new AddTrackUseCase();
  readonly #keyValueAt = new KeyValueAtUseCase();
  readonly #moveRow = new MoveRowUseCase();
  readonly #setTrackInterpolation = new SetTrackInterpolationUseCase();

  constructor(props: ChannelsProps) {
    this.#props = props;
    // a track is dragged inside its group only — across groups the order means nothing
    this.drag = new RowDrag(
      "application/x-xtc-animation-track",
      (from, to) => this.#setTracks(this.#moveRow.execute(this.#props.data().tracks, from, to)),
      (from, to) => this.#groupOf(from) === this.#groupOf(to),
    );
  }

  get locked() {
    return this.#session.animationLocked;
  }
  get groups() {
    return this.#props.groups();
  }
  get collapsed() {
    return this.#props.collapsed();
  }
  get frame() {
    return this.#session.frame;
  }

  toggle = (group: string) => this.#props.toggleGroup(group);

  // a track's input is linked to the node it animates — only then does it have a value to key
  linked = (track: AnimationTrack) => trackLink(this.#session.edges, this.#props.id(), track.id) !== undefined;

  canAddKey = (track: AnimationTrack) =>
    !this.locked && !track.keys.some((key) => key.frame === this.frame);

  // the handles are inside the rows — xyflow re-measures them once the rows change
  #setTracks = (tracks: AnimationTrack[]) => {
    this.#props.setData({ tracks });
    this.#props.remeasure();
  };

  #groupOf = (index: number) =>
    this.#props.groups().find(({ rows }) => rows.some((row) => row.index === index))?.id;

  onaddtrack = () => this.#setTracks(this.#addTrack.execute(this.#props.data().tracks));

  oncurve = (track: AnimationTrack) => ({ currentTarget }: Event & { currentTarget: HTMLSelectElement }) =>
    this.#props.setData({
      tracks: this.#setTrackInterpolation.execute(this.#props.data().tracks, track.id, currentTarget.value as Interpolation),
    });

  onaddkey = (track: AnimationTrack) => {
    const value = this.#keyValueAt.execute(
      track,
      this.frame,
      this.#session.trackParamValue(this.#props.id(), track.id),
    );
    if (value === null) return;
    this.#props.setData({ tracks: this.#addKey.execute(this.#props.data().tracks, track.id, this.frame, value) });
    this.#props.select({ track: track.id, frame: this.frame });
  };

  onremovetrack = (track: AnimationTrack) => {
    this.#session.removeTrack(this.#props.id(), track.id);
    this.#props.remeasure();
  };
}
