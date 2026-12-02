import { describe, expect, test } from "bun:test";
import type { LayerRow } from "@xtc-toaster/contract";
import { MoveRowUseCase } from "./move-row.use-case";

const moveRow = new MoveRowUseCase();

const rows: LayerRow[] = [
  { id: "a", blendMode: "add" },
  { id: "b", blendMode: "normal" },
  { id: "c", blendMode: "lch-hue" },
];
const ids = (list: LayerRow[]) => list.map(({ id }) => id);

describe("moveRow", () => {
  test.each([
    [0, 2, ["b", "c", "a"]],
    [2, 0, ["c", "a", "b"]],
    [1, 1, ["a", "b", "c"]],
  ])("row %p dropped at %p", (from, to, order) => {
    expect(ids(moveRow.execute(rows, from, to))).toEqual(order);
  });
});
