import { describe, expect, test } from "bun:test";
import {
  ZOOM,
  fitPxPerFrame,
  frameAt,
  localX,
  rulerLabels,
  rulerStep,
  zoomPxPerFrame,
} from "./timeline-view.hook";

describe("the timeline's view", () => {
  test("ruler labels: 1 / 2 / 5 / 10 … frames apart, at least 32 px, bounded on a far key", () => {
    expect(rulerLabels(12, 12)).toEqual([0, 5, 10]);
    expect(rulerLabels(4, 40)).toEqual([0, 1, 2, 3]);
    expect(rulerLabels(10, 16)).toEqual([0, 2, 4, 6, 8]);
    expect(rulerStep(4, 100)).toBe(10);
    expect(rulerLabels(1_000_000_000, 12).length).toBeLessThanOrEqual(200);
  });

  test("zoom: fit fills the width, Ctrl+wheel steps between the bounds or up to the fit", () => {
    expect(fitPxPerFrame(808, 24)).toBeCloseTo(33.67, 2);
    expect(fitPxPerFrame(808, 10_000)).toBe(ZOOM.min);
    expect(zoomPxPerFrame(10, 1, 10)).toBe(12.5);
    expect(zoomPxPerFrame(10, -1, 10)).toBe(8);
    expect(zoomPxPerFrame(ZOOM.max, 1, 10)).toBe(ZOOM.max);
    expect(zoomPxPerFrame(ZOOM.min, -1, 10)).toBe(ZOOM.min);
    // two frames fit at 404 px: zooming out from there is allowed, past it — not
    expect(zoomPxPerFrame(404, 1, 404)).toBe(404);
    expect(frameAt(100, 33)).toBe(3);
    expect(frameAt(-5, 33)).toBe(0);
  });

  test("a point in an element's own px: the screen rect is scaled by the canvas zoom, the offset is not", () => {
    const element = {
      getBoundingClientRect: () => ({ left: 100, width: 50 }),
      offsetWidth: 100,
    } as unknown as HTMLElement;
    // 125 screen px is 25 px into a rect 50 wide that stands at 100 — in an element 100 wide that is 50
    expect(localX(125, element)).toBe(50);
    expect(localX(100, element)).toBe(0);
  });
});
