import { mkdir } from "node:fs/promises";
import {
  CleanupUploadsUseCase,
  ExportAnimationUseCase,
  FindAnimationUseCase,
  SaveUploadUseCase,
} from "server/application";
import {
  FsAnimationsRepository,
  FsUploadsRepository,
  LibAnimationAssemblyAdapter,
  LibImageInfoAdapter,
  SystemClockAdapter,
  createBunServer,
  render,
} from "server/infrastructure";
import type { RenderFrame } from "server/infrastructure";
import { loadConfig } from "./config";

const config = loadConfig(process.env);

// the entrypoint assembles: no composition/ yet (arch-bnd-05, until the server is refactored further)
await mkdir(config.uploadsDir, { recursive: true });

const uploads = new FsUploadsRepository({
  dir: config.uploadsDir,
  maxTotalBytes: config.uploadsMaxTotalBytes,
});
const animations = new FsAnimationsRepository(config.uploadsDir);

// the presentation's port to the rendering: one frame at a time, in the queue in front of the worker
const renderFrame: RenderFrame = ({ graph, outPath }) =>
  render({ graph, uploadsDir: config.uploadsDir, maxLayers: config.renderMaxLayers, outPath });

const cleanupUploads = new CleanupUploadsUseCase({
  uploads,
  animations,
  clock: new SystemClockAdapter(),
  uploadsTtlMs: config.uploadsTtlMs,
  framesTtlMs: config.framesTtlMs,
});

const server = await createBunServer({
  port: config.port,
  hostname: config.hostname,
  staticDir: config.staticDir,
  saveUpload: new SaveUploadUseCase({ uploads, imageInfo: new LibImageInfoAdapter() }),
  render: renderFrame,
  exportAnimation: new ExportAnimationUseCase({
    animations,
    assembly: new LibAnimationAssemblyAdapter(),
    renderFrameTo: (graph, pngPath) => renderFrame({ graph, outPath: pngPath }).then(() => {}),
    maxFrames: config.renderMaxFrames,
  }),
  findAnimation: new FindAnimationUseCase(animations),
});

const cleanup = () =>
  cleanupUploads
    .execute()
    .then(({ uploads: gone, frames }) => {
      if (gone > 0) console.log(`uploads: ${gone} expired removed`);
      if (frames > 0) console.log(`animations: ${frames} leftover frame sequences removed`);
    })
    .catch((error) => console.error("cleanup failed", error));
await cleanup();
// unref — the timer alone doesn't keep the process (or a test run) alive
setInterval(cleanup, config.cleanupIntervalMs).unref();

console.log(`server listening on ${server.url}`);
