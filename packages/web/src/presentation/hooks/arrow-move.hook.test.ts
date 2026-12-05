import { describe, expect, test } from "bun:test";
import { arrowDelta } from "./arrow-move.hook";

describe("arrow keys nudge the selection", () => {
  test("one pixel per press, four with Shift", () => {
    expect(arrowDelta("ArrowUp", false)).toEqual({ x: 0, y: -1 });
    expect(arrowDelta("ArrowRight", false)).toEqual({ x: 1, y: 0 });
    expect(arrowDelta("ArrowDown", false)).toEqual({ x: 0, y: 1 });
    expect(arrowDelta("ArrowLeft", false)).toEqual({ x: -1, y: 0 });
    expect(arrowDelta("ArrowUp", true)).toEqual({ x: 0, y: -4 });
    expect(arrowDelta("ArrowRight", true)).toEqual({ x: 4, y: 0 });
  });

  test("anything else asks for no move", () => {
    expect(arrowDelta("Enter", false)).toBeNull();
    expect(arrowDelta("a", true)).toBeNull();
    expect(arrowDelta("ArrowUpLeft", false)).toBeNull();
  });
});
