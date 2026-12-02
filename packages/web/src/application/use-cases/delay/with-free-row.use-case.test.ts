import { describe, expect, test } from "bun:test";
import type { FlowEdge } from "../../entities";
import { WithFreeRowUseCase } from "./with-free-row.use-case";

const withFreeRow = new WithFreeRowUseCase();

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
      })) as FlowEdge[];
    expect(withFreeRow.execute(rows, linked("row-1"), "d")).toBe(rows); // nothing to change — the same array
    expect(withFreeRow.execute(rows, linked("row-1", "row-2"), "d")).toEqual([
      ...rows,
      { id: "row-3" },
    ]);
    expect(
      withFreeRow.execute([...rows, { id: "row-3" }], linked("row-1"), "d"),
    ).toEqual(rows);
    expect(withFreeRow.execute(rows, linked("row-2"), "d")).toEqual([
      ...rows,
      { id: "row-3" },
    ]); // a free row between stays
    expect(withFreeRow.execute([], [], "d")).toEqual([{ id: "row-1" }]);
  });
});
