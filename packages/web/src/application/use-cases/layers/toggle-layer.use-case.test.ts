import { describe, expect, test } from "bun:test";
import type { LayerRow } from "@xtc-toaster/contract";
import { ToggleLayerUseCase } from "./toggle-layer.use-case";

const toggleLayer = new ToggleLayerUseCase();

describe("toggleLayer", () => {
  test("hide / show: visible false only while hidden", () => {
    const rows: LayerRow[] = [
      { id: "a", blendMode: "add" },
      { id: "b", blendMode: "normal" },
    ];
    const hidden = toggleLayer.execute(rows, "b");
    expect(hidden[1]).toEqual({ id: "b", blendMode: "normal", visible: false });
    expect(toggleLayer.execute(hidden, "b")[1]).toEqual({
      id: "b",
      blendMode: "normal",
    });
  });
});
