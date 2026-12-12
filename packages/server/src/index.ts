import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import {
  CleanupUploadsUseCase,
  ExportAnimationUseCase,
  FindAnimationUseCase,
  SaveUploadUseCase,
  RENDER_MAX_FRAMES_DEFAULT,
  RENDER_MAX_LAYERS_DEFAULT,
} from "./application";
import {
  FsAnimationsRepository,
  FsUploadsRepository,
  LibAnimationAssemblyAdapter,
  LibImageInfoAdapter,
  SystemClockAdapter,
  createBunServer,
  render,
} from "./infrastructure";
import type { RenderFrame } from "./infrastructure";

const env = process.env;

// a typo in the env must not turn into NaN — NaN quota would evict every upload
const positive = (name: string, fallback: number) => {
  const value = Number(env[name] || fallback); // empty — unset (compose passes ${VAR:-})
  if (!(value > 0)) throw new Error(`${name} must be a positive number, got "${env[name]}"`);
  return value;
};

const uploadsDir = env.UPLOADS_DIR ?? resolve(import.meta.dirname, "../../../assets/uploads");
// per render, over all layers nodes; the prod value comes from the memory measurement (sprint 4)
const maxLayers = positive("RENDER_MAX_LAYERS", RENDER_MAX_LAYERS_DEFAULT);
// frames of one gif export; each costs a full render — the cap bounds how long one export holds the worker
const maxFrames = positive("RENDER_MAX_FRAMES", RENDER_MAX_FRAMES_DEFAULT);

// the entrypoint assembles: no composition/ yet (arch-bnd-05, until the server is refactored further)
await mkdir(uploadsDir, { recursive: true });

const uploads = new FsUploadsRepository({
  dir: uploadsDir,
  maxTotalBytes: positive("UPLOADS_MAX_TOTAL_MB", 512) * 1024 * 1024,
});
const animations = new FsAnimationsRepository(uploadsDir);

// the presentation's port to the rendering: one frame at a time, in the queue in front of the worker
const renderFrame: RenderFrame = ({ graph, outPath }) => render({ graph, uploadsDir, maxLayers, outPath });

const cleanupUploads = new CleanupUploadsUseCase({
  uploads,
  animations,
  clock: new SystemClockAdapter(),
  uploadsTtlMs: positive("UPLOADS_TTL_HOURS", 24) * 3_600_000,
});

const server = await createBunServer({
  port: Number(env.PORT ?? 3000),
  // prod: 127.0.0.1 — network_mode: host, outside only through caddy
  hostname: env.HOST ?? "0.0.0.0",
  staticDir: env.STATIC_DIR || undefined,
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

const CLEANUP_INTERVAL_MS = 3_600_000;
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
setInterval(cleanup, CLEANUP_INTERVAL_MS).unref();

console.log(`server listening on ${server.url}`);