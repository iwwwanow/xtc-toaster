import type { BlendMode, LayerRow } from "@xtc-toaster/contract";

export class SetBlendModeUseCase {
  execute(
    layers: readonly LayerRow[],
    id: string,
    blendMode: BlendMode,
  ): LayerRow[] {
    return layers.map((layer) =>
      layer.id === id ? { ...layer, blendMode } : layer,
    );
  }
}
