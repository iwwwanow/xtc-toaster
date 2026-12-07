import type { LayerRow } from "@xtc-toaster/contract";

// the row goes; its link — by remove-row-edges, a track's too
export class RemoveLayerUseCase {
  execute(layers: readonly LayerRow[], id: string): LayerRow[] {
    return layers.filter((layer) => layer.id !== id);
  }
}
