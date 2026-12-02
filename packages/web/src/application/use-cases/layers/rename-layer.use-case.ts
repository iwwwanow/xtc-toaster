import { LAYER_NAME_MAX, type LayerRow } from "@xtc-toaster/contract";

// the shown name: the user's, else from the id ("layer-3" → "layer 3") — it moves with the row either way
export const layerName = ({ id, name }: LayerRow): string =>
  name ?? id.replaceAll("-", " ");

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
