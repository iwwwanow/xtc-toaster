import { describe, expect, test } from "bun:test";
import { INITIAL_DATA } from "@xtc-toaster/contract";
import type { LayerRow } from "@xtc-toaster/contract";
import { AddLayerUseCase } from "./add-layer.use-case";

const addLayer = new AddLayerUseCase();
const ids = (list: LayerRow[]) => list.map(({ id }) => id);

describe("addLayer", () => {
  test("a new row goes on top, normal, with an id not in use", () => {
    const added = addLayer.execute(INITIAL_DATA.layers.layers);
    expect(added[0]).toEqual({ id: "layer-3", blendMode: "normal" });
    expect(ids(added.slice(1))).toEqual(["layer-2", "layer-1"]);
  });

  test("a removed row's id is not handed out again while a later one lives", () => {
    const [, ...rest] = addLayer.execute(
      addLayer.execute(INITIAL_DATA.layers.layers),
    ); // layer-4 on top, then layer-3
    const added = addLayer.execute(rest.filter(({ id }) => id !== "layer-1"));
    expect(new Set(ids(added)).size).toBe(added.length);
  });
});
