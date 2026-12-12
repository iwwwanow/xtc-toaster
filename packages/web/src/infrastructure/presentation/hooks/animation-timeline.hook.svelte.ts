import { tick } from "svelte";
import { timelineWindow } from "@xtc-toaster/contract";
import { MoveKeysUseCase } from "web/application";
import { getEditorSession } from "../state";
import type { ViewNodeOf } from "../state";
import { DRAG_THRESHOLD } from "../utils";
import { blockedFrames, dragKeyTo } from "./key-drag.hook";
import type { SelectedKey } from "./key-selection.hook";
import { movePlayhead } from "./timeline.hook";
import { frameAt, localX } from "./timeline-view.hook";
import type { TimelineZoom } from "./timeline-zoom.hook.svelte";
import { trackGroups } from "./track-groups.hook";

type Data = ViewNodeOf<"animation">["data"];

type KeyDrag = {
  ids: string[];
  from: number;
  to: number;
  x: number;
  dragging: boolean;
  blocked: Set<number>;
  select: string | null;
};

// what the timeline needs of the node it is drawn in: the toast's data, its writer and the bound selection
interface TimelineProps {
  id: () => string;
  data: () => Data;
  view: () => TimelineZoom;
  setData: (next: Partial<Data>) => void;
  selected: () => SelectedKey | null;
  select: (next: SelectedKey | null) => void;
}

// the timeline under the channels: the ruler and the playhead, a row of keys per track. Zooming and scrolling are ui
// only; moving the playhead and dragging a key are the toast's — the timeline writes them back. `useTimeline(props)`
// returns the one instance the markup reads and binds back (`bind:this` for the content box, `bind:clientWidth` for
// the zoom's width).
export const useTimeline = (props: TimelineProps): Timeline => new Timeline(props);

class Timeline {
  // the content box the pointer is measured against — the diamonds are re-keyed by frame as they move
  content = $state<HTMLElement>();

  #scrubbing = false;
  #keyDrag = $state<KeyDrag | null>(null);
  readonly #props: TimelineProps;
  readonly #session = getEditorSession();
  readonly #moveKeys = new MoveKeysUseCase();

  constructor(props: TimelineProps) {
    this.#props = props;
  }

  get win() {
    return timelineWindow(this.#props.data());
  }
  get canMove() {
    return this.#session.connected && this.#session.exporting === null;
  }
  get locked() {
    return this.#session.animationLocked;
  }
  get frame() {
    return this.#session.frame;
  }
  get selected() {
    return this.#props.selected();
  }
  get shownTracks() {
    const drag = this.#keyDrag;
    return drag?.dragging && drag.to !== drag.from
      ? (this.#moveKeys.execute(this.#props.data().tracks, drag.ids, drag.from, drag.to) ?? this.#props.data().tracks)
      : this.#props.data().tracks;
  }
  get shownGroups() {
    return trackGroups(this.#session.nodes, this.#session.edges, this.#props.id(), this.shownTracks, this.#session.groups);
  }

  // scrubbing, blender's: press on the ruler and drag — every whole frame passed is rendered (latest-wins)
  go = (frame: number | null) => movePlayhead(this.#session, this.#props.data(), frame, this.canMove);
  scrubTo = (event: PointerEvent & { currentTarget: HTMLElement }) =>
    this.go(frameAt(localX(event.clientX, event.currentTarget), this.#props.view().px));
  onrulerdown = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (!this.canMove || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    this.#scrubbing = true;
    this.scrubTo(event);
  };
  onrulermove = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (this.#scrubbing) this.scrubTo(event);
  };
  endScrub = () => {
    this.#scrubbing = false;
  };

  // the wheel over the timeline scrolls it sideways (the node's own area takes it from the canvas — nowheel, and
  // there is nothing to scroll vertically); Ctrl+wheel zooms around the cursor's frame. Not passive: it must stop
  // the browser's own Ctrl+wheel page zoom
  wheel = (element: HTMLElement) => {
    const view = this.#props.view();
    const onwheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        if (event.deltaX === 0) element.scrollLeft += event.deltaY;
        return;
      }
      event.preventDefault();
      const cursor = localX(event.clientX, element);
      const at = (element.scrollLeft + cursor) / view.px;
      view.step(event.deltaY < 0 ? 1 : -1);
      void tick().then(() => (element.scrollLeft = at * view.px - cursor));
    };
    element.addEventListener("wheel", onwheel, { passive: false });
    return () => element.removeEventListener("wheel", onwheel);
  };

  // Dragging keys: a diamond of a track, or a summary diamond — every key its group has on that frame. Pressed, the
  // pointer is caught by the timeline's content (the diamonds are re-keyed by frame as they move); past
  // DRAG_THRESHOLD it's a drag, else a click that selects. Shown moved while dragging, written on release — one
  // render, not one per frame passed
  onkeypointerdown = (ids: string[], frame: number, select: string | null) => (event: PointerEvent) => {
    if (this.locked || event.button !== 0 || !this.content) return;
    event.stopPropagation();
    this.content.setPointerCapture(event.pointerId);
    this.#keyDrag = {
      ids,
      from: frame,
      to: frame,
      x: event.clientX,
      dragging: false,
      blocked: blockedFrames(this.#props.data().tracks, ids, frame),
      select,
    };
  };
  onkeysmove = (event: PointerEvent) => {
    const drag = this.#keyDrag;
    if (!drag || !this.content) return;
    if (!drag.dragging && Math.abs(event.clientX - drag.x) < DRAG_THRESHOLD) return;
    drag.dragging = true;
    drag.to = dragKeyTo(drag.blocked, drag.to, frameAt(localX(event.clientX, this.content), this.#props.view().px));
  };
  onkeysup = () => {
    const drag = this.#keyDrag;
    this.#keyDrag = null;
    if (!drag) return;
    const selected = this.selected;
    if (!drag.dragging) {
      if (drag.select) this.#props.select({ track: drag.select, frame: drag.from });
      return;
    }
    const tracks = drag.to === drag.from ? null : this.#moveKeys.execute(this.#props.data().tracks, drag.ids, drag.from, drag.to);
    if (!tracks) return;
    this.#props.setData({ tracks });
    // the selected key goes with it
    if (selected && drag.ids.includes(selected.track) && selected.frame === drag.from)
      this.#props.select({ ...selected, frame: drag.to });
    else if (drag.select) this.#props.select({ track: drag.select, frame: drag.to });
  };
  cancelKeys = () => {
    this.#keyDrag = null;
  };
}
