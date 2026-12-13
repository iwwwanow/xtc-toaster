import { timelineWindow } from "@xtc-toaster/contract";
import { getEditorSession } from "../state";
import type { ViewNodeOf } from "../state";
import { movePlayhead, nextKeyFrame, prevKeyFrame, windowFrom } from "./timeline.hook";
import type { TimelineZoom } from "./timeline-zoom.hook.svelte";

type Data = ViewNodeOf<"animation">["data"];

// what the transport needs of the node it is drawn in: the toast's data and the zoom it fits
interface TransportProps {
  id: () => string;
  data: () => Data;
  view: () => TimelineZoom;
}

// Blender's timeline header: the transport, the frame and the window's range. `useAnimationTransport(props)` returns
// the one instance the markup reads; the playhead itself lives in the session.
export const useAnimationTransport = (props: TransportProps): Transport => new Transport(props);

class Transport {
  readonly #props: TransportProps;
  readonly #session = getEditorSession();

  constructor(props: TransportProps) {
    this.#props = props;
  }

  get win() {
    return timelineWindow(this.#props.data());
  }
  get locked() {
    return this.#session.animationLocked;
  }
  get frame() {
    return this.#session.frame;
  }
  get playing() {
    return this.#session.playing;
  }
  get canRender() {
    return this.#session.canRender;
  }
  // the playhead moves while a render runs (latest-wins), not during an export
  get canMove() {
    return this.#session.connected && this.#session.exporting === null;
  }
  get prevKey() {
    return prevKeyFrame(this.#props.data(), this.frame);
  }
  get nextKey() {
    return nextKeyFrame(this.#props.data(), this.frame);
  }
  // the transport: every move stops play and stays in the window; null — nowhere to go
  go = (frame: number | null) => movePlayhead(this.#session, this.#props.data(), frame, this.canMove);

  togglePlay = () => this.#session.togglePlay();

  setFps = (fps: number) =>
    this.#session.setNodeData(this.#props.id(), { ...this.#props.data(), fps });

  // a new window from its first and last frame; start 0 leaves the toast (setNodeData — setData would keep the field)
  setWindow = (first: number, last: number) => {
    const { start: _, ...rest } = this.#props.data();
    this.#session.setNodeData(this.#props.id(), { ...rest, ...windowFrom(first, last) });
  };

  // off leaves the toast — setData merges, it would keep the old field
  setCycle = (on: boolean) => {
    const { cycle: _, ...rest } = this.#props.data();
    this.#session.setNodeData(this.#props.id(), on ? { ...rest, cycle: true } : rest);
  };
}
