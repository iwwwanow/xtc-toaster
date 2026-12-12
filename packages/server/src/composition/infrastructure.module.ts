import { CleanupUploadsUseCase } from "server/application";
import type { Config } from "../config";
import {
  FsAnimationsRepository,
  FsUploadsRepository,
  LibAnimationAssemblyAdapter,
  LibImageInfoAdapter,
  SystemClockAdapter,
  createRenderQueue,
  renderWorkerUrl,
} from "server/infrastructure";
import type { RenderFrame } from "server/infrastructure";

// The cleanup cycle: the first sweep at once, then every `intervalMs`. `unref` — the timer alone doesn't keep the
// process (or a test run) alive. Phase 3 moves the cycle into a worker of its own.
export interface CleanupCycle {
  start(): void;
  stop(): void;
}

// The infrastructure module: every concrete adapter and repository. Nothing outside composition/ constructs these —
// the layers see the ports (arch-bnd-05).
export interface InfrastructureModule {
  uploads: FsUploadsRepository;
  animations: FsAnimationsRepository;
  imageInfo: LibImageInfoAdapter;
  animationAssembly: LibAnimationAssemblyAdapter;
  clock: SystemClockAdapter;
  /** one frame of the graph off the main thread — the queue in front of the render worker */
  renderFrame: RenderFrame;
  cleanup: CleanupCycle;
}

export function buildInfrastructure(config: Config): InfrastructureModule {
  const uploads = new FsUploadsRepository({ dir: config.uploadsDir, maxTotalBytes: config.uploadsMaxTotalBytes });
  const animations = new FsAnimationsRepository(config.uploadsDir);
  const clock = new SystemClockAdapter();

  // the worker reads its own settings from `process.env` (loadConfig) — the config picked here is the one it gets,
  // so a test's uploads dir and cap reach it too
  const render = createRenderQueue(renderWorkerUrl, {
    ...(Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== undefined)) as Record<string, string>),
    UPLOADS_DIR: config.uploadsDir,
    RENDER_MAX_LAYERS: String(config.renderMaxLayers),
  });

  // the presentation's port to the rendering: one frame at a time, in the queue in front of the worker
  const renderFrame: RenderFrame = ({ graph, outPath }) => render({ graph, outPath });

  const cleanupUploads = new CleanupUploadsUseCase({
    uploads,
    animations,
    clock,
    uploadsTtlMs: config.uploadsTtlMs,
    framesTtlMs: config.framesTtlMs,
  });
  let timer: ReturnType<typeof setInterval> | undefined;

  const sweep = () =>
    cleanupUploads
      .execute()
      .then(({ uploads: gone, frames }) => {
        if (gone > 0) console.log(`uploads: ${gone} expired removed`);
        if (frames > 0) console.log(`animations: ${frames} leftover frame sequences removed`);
      })
      .catch((error) => console.error("cleanup failed", error));

  return {
    uploads,
    animations,
    imageInfo: new LibImageInfoAdapter(),
    animationAssembly: new LibAnimationAssemblyAdapter(),
    clock,
    renderFrame,
    cleanup: {
      start: () => {
        timer ??= setInterval(sweep, config.cleanupIntervalMs);
        timer.unref();
        void sweep();
      },
      stop: () => {
        if (timer) clearInterval(timer);
        timer = undefined;
      },
    },
  };
}
