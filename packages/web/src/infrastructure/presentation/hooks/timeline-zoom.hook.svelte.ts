import { fitPxPerFrame, zoomPxPerFrame } from "./timeline-view.hook";

// The timeline's view: px a frame takes. Fit (blender's View All) until Ctrl+wheel sets one; `reset` goes back to
// fit. The width is the timeline's own layout px (clientWidth isn't scaled by the canvas zoom), the end — the last
// rendered frame of the node's window.
export class TimelineZoom {
  width = $state(0);
  zoom = $state<number | null>(null);

  constructor(private readonly end: () => number) {}

  get fit(): number {
    return fitPxPerFrame(this.width, this.end());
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
