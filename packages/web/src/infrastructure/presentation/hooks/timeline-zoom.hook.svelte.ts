import type { AnimationNode } from "@xtc-toaster/contract";
import { TimelineEndUseCase } from "../../../application";
import { fitPxPerFrame, zoomPxPerFrame } from "./timeline-view.hook";

const endOf = new TimelineEndUseCase();
type Data = AnimationNode["data"];

// The timeline's view: the window's end, px a frame takes, the frame's x. Fit (blender's View All) until Ctrl+wheel
// sets a px per frame; `reset` goes back to fit. The width is the timeline's own layout px (clientWidth isn't scaled
// by the canvas zoom).
export class TimelineZoom {
  width = $state(0);
  zoom = $state<number | null>(null);

  constructor(private readonly data: () => Data) {}

  // the last rendered frame of the node's window
  get end(): number {
    return endOf.execute(this.data());
  }

  get fit(): number {
    return fitPxPerFrame(this.width, this.end);
  }

  get px(): number {
    return this.zoom ?? this.fit;
  }

  frameX(frame: number): number {
    return frame * this.px + this.px / 2;
  }

  // one Ctrl+wheel step around the current px, between the zoom's bounds or up to the fit
  step(direction: 1 | -1) {
    this.zoom = zoomPxPerFrame(this.px, direction, this.fit);
  }

  reset() {
    this.zoom = null;
  }
}
