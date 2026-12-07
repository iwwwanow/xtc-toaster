import { describe, expect, test } from "bun:test";
import type { LayerRow } from "@xtc-toaster/contract";
import { RemoveLayerUseCase } from "./remove-layer.use-case";

const removeLayer = new RemoveLayerUseCase();

describe("removeLayer", () => {
  test("the row goes, the rest keep their order", () => {
    const rows: LayerRow[] = [
      { id: "a", blendMode: "add" },
      { id: "b", blendMode: "normal" },
      { id: "c", blendMode: "lch-hue" },
    ];
    expect(removeLayer.execute(rows, "b").map(({ id }) => id)).toEqual([
      "a",
      "c",
    ]);
  });
});
