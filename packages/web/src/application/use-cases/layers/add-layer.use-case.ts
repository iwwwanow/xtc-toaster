import type { LayerRow } from "@xtc-toaster/contract";

// Layers rows, top first. Pure — session applies the result to the node data (and the edges).

// a new row goes on top
export class AddLayerUseCase {
  execute(layers: readonly LayerRow[]): LayerRow[] {
    return [{ id: this.nextId(layers), blendMode: "normal" }, ...layers];
  }

  // a row id is its handle id: unique within the node, never reused while the node lives — a link keeps it
  private nextId(layers: readonly LayerRow[]): string {
    let n = layers.length + 1;
    while (layers.some(({ id }) => id === `layer-${n}`)) n++;
    return `layer-${n}`;
  }
}
