import type { LayerRow } from "@xtc-toaster/contract";

// the shown name: the user's, else from the id ("layer-3" → "layer 3") — it moves with the row either way
export const layerName = ({ id, name }: LayerRow): string =>
  name ?? id.replaceAll("-", " ");