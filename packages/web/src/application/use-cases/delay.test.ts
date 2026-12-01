import { describe, expect, test } from "bun:test";
import { withFreeRow } from "./delay";

describe("a delay's rows", () => {
  test("keeps one free row at the bottom: added when the last is linked, extra free ones dropped", () => {
    const rows = [{ id: "row-1" }, { id: "row-2" }];
    const linked = (...ids: string[]) =>
      ids.map((id) => ({
        id,
        source: "m",
        sourceHandle: "x",
        target: "d",
        targetHandle: id,
      }));
    expect(withFreeRow(rows, linked("row-1"), "d")).toBe(rows); // nothing to change — the same array
    expect(withFreeRow(rows, linked("row-1", "row-2"), "d")).toEqual([
      ...rows,
      { id: "row-3" },
    ]);
    expect(
      withFreeRow([...rows, { id: "row-3" }], linked("row-1"), "d"),
    ).toEqual(rows);
    expect(withFreeRow(rows, linked("row-2"), "d")).toEqual([
      ...rows,
      { id: "row-3" },
    ]); // a free row between stays
    expect(withFreeRow([], [], "d")).toEqual([{ id: "row-1" }]);
  });
});
