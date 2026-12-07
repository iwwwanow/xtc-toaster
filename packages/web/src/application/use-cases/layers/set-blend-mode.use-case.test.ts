import { describe, expect, test } from "bun:test";
import type { LayerRow } from "@xtc-toaster/contract";
import { SetBlendModeUseCase } from "./set-blend-mode.use-case";

const setBlendMode = new SetBlendModeUseCase();

describe("setBlendMode", () => {
  test("the row takes the mode, the rest stay as they were", () => {
    const rows: LayerRow[] = [
      { id: "a", blendMode: "add" },
      { id: "b", blendMode: "normal" },
    ];
    const next = setBlendMode.execute(rows, "b", "add");
    expect(next[1]).toEqual({ id: "b", blendMode: "add" });
    expect(next[0]).toBe(rows[0]!);
  });
});
