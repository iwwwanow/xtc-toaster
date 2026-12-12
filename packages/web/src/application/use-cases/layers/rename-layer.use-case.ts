import { LAYER_NAME_MAX } from "@xtc-toaster/contract";
import type { LayerRow } from "@xtc-toaster/contract";
import { layerName } from "../../shared/layer-name.util";

// trimmed; empty or the id-derived name → back to no name of its own
export class RenameLayerUseCase {
  execute(layers: readonly LayerRow[], id: string, name: string): LayerRow[] {
    return layers.map((layer) => {
      if (layer.id !== id) return layer;
      const { name: _, ...rest } = layer;
      const trimmed = name.trim().slice(0, LAYER_NAME_MAX);
      return trimmed && trimmed !== layerName(rest)
        ? { ...rest, name: trimmed }
        : rest;
    });
  }
}
