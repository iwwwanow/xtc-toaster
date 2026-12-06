import { describe, expect, test } from "bun:test";
import type { LayerRow } from "@xtc-toaster/contract";
import { MoveRowUseCase } from "./move-row.use-case";
import { RenameLayerUseCase } from "./rename-layer.use-case";
import { layerName } from "../../shared/layer-name.util";

const renameLayer = new RenameLayerUseCase();
const moveRow = new MoveRowUseCase();

const layers = (): LayerRow[] => [
  { id: "a", blendMode: "add" },
  { id: "b", blendMode: "normal" },
  { id: "c", blendMode: "lch-hue" },
];

describe("layer names", () => {
  test("the name comes from the id until the user sets one — it moves with the row", () => {
    expect(layerName({ id: "layer-3", blendMode: "normal" })).toBe("layer 3");
    expect(
      layerName(
        moveRow.execute(renameLayer.execute(layers(), "a", " poppies "), 0, 2)[2]!,
      ),
    ).toBe("poppies");
  });

  test("an empty name or the id-derived one drops the name", () => {
    const named = renameLayer.execute(
      [{ id: "layer-1", blendMode: "normal" }],
      "layer-1",
      "poppies",
    );
    expect(renameLayer.execute(named, "layer-1", "  ")[0]).toEqual({
      id: "layer-1",
      blendMode: "normal",
    });
    expect(renameLayer.execute(named, "layer-1", "layer 1")[0]).toEqual({
      id: "layer-1",
      blendMode: "normal",
    });
  });
});
