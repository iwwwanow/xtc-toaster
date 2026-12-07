import { describe, expect, test } from "bun:test";
import { linksUnder } from "./links.util";

describe("linksUnder", () => {
  const rect = { x: 100, y: 100, width: 100, height: 60 };
  // a straight wire at y, a bezier as getBezierPath writes it
  const wire = (id: string, y: number) => ({
    id,
    d: `M0,${y} C150,${y} 150,${y} 300,${y}`,
  });

  test("the links crossing the box, the one nearest its center first", () => {
    expect(
      linksUnder(rect, [wire("far", 105), wire("near", 128), wire("off", 300)]),
    ).toEqual(["near", "far"]);
  });

  test("the curve counts, not the straight line between its ends", () => {
    // (0, 0) → (300, 0) bowed down: y ≈ 130–150 over the box's x — the chord at y 0 would cross a box at y 0–60
    const bowed = [{ id: "bowed", d: "M0,0 C100,200 200,200 300,0" }];
    expect(linksUnder({ ...rect, y: 0 }, bowed)).toEqual([]);
    expect(linksUnder({ ...rect, y: 120 }, bowed)).toEqual(["bowed"]);
  });

  test("a path it can't read is skipped", () => {
    expect(linksUnder(rect, [{ id: "line", d: "M0,130 L300,130" }])).toEqual(
      [],
    );
  });
});
