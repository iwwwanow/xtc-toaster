// TODO: почему это отдельный модуль?
import type { RenderUseCaseDeps } from "server/application";
import { loadUpload } from "server/infrastructure";
import { LibRenderAdapter } from "server/infrastructure";
import type { Config } from "../config";

// The render worker's assembly: the lib-backed ops, the uploads behind the LoadImage port, the layer cap. The
// worker's entrypoint reads the same config itself — the request carries the graph and the output only.
export const buildRenderWorker = (config: Config): RenderUseCaseDeps => ({
  renderer: new LibRenderAdapter(),
  loadImage: (imageId) => loadUpload(config.uploadsDir, imageId),
  maxLayers: config.renderMaxLayers,
});
