import type { LayerRow } from "@xtc-toaster/contract";

// visible: false only while hidden — a shown row has no field, like the toast files without it
export class ToggleLayerUseCase {
  execute(layers: readonly LayerRow[], id: string): LayerRow[] {
    return layers.map((layer) => {
      if (layer.id !== id) return layer;
      const { visible, ...rest } = layer;
      return visible === false ? rest : { ...rest, visible: false };
    });
  }
}
