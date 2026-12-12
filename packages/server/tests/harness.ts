// The integration tests' assembly of the server — the same one src/index.ts makes, with the settings each test
// needs: an uploads directory, its quota, a static build, the render caps.
import { mkdir } from "node:fs/promises";
import {
  ExportAnimationUseCase,
  FindAnimationUseCase,
  RENDER_MAX_FRAMES_DEFAULT,
  RENDER_MAX_LAYERS_DEFAULT,
  SaveUploadUseCase,
} from "../src/application";
import {
  FsAnimationsRepository,
  FsUploadsRepository,
  LibAnimationAssemblyAdapter,
  LibImageInfoAdapter,
  createBunServer,
  render,
  type RenderFrame,
} from "../src/infrastructure";

export type HarnessOptions = {
  dir: string;
  maxTotalBytes: number;
  staticDir?: string;
  maxLayers?: number;
  maxFrames?: number;
};

export const startServer = async ({
  dir,
  maxTotalBytes,
  staticDir,
  maxLayers = RENDER_MAX_LAYERS_DEFAULT,
  maxFrames = RENDER_MAX_FRAMES_DEFAULT,
}: HarnessOptions) => {
  await mkdir(dir, { recursive: true });

  const uploads = new FsUploadsRepository({ dir, maxTotalBytes });
  const animations = new FsAnimationsRepository(dir);
  const renderFrame: RenderFrame = ({ graph, outPath }) => render({ graph, uploadsDir: dir, maxLayers, outPath });

  return createBunServer({
    port: 0,
    staticDir,
    saveUpload: new SaveUploadUseCase({ uploads, imageInfo: new LibImageInfoAdapter() }),
    render: renderFrame,
    exportAnimation: new ExportAnimationUseCase({
      animations,
      assembly: new LibAnimationAssemblyAdapter(),
      renderFrameTo: (graph, pngPath) => renderFrame({ graph, outPath: pngPath }).then(() => {}),
      maxFrames,
    }),
    findAnimation: new FindAnimationUseCase(animations),
  });
};