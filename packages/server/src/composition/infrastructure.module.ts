import type { Logger } from "server/application";
import type { Config } from "../config";
import {
  ConsoleLoggerAdapter,
  FsAnimationsRepository,
  FsUploadsRepository,
  LibAnimationAssemblyAdapter,
  LibImageInfoAdapter,
  SystemClockAdapter,
  createRenderQueue,
  renderWorkerUrl,
} from "server/infrastructure";
import type { RenderFrame } from "server/infrastructure";

// The cleanup process: the disk sweep runs in a worker of its own, so the main thread never blocks on the disk and
// the timer is not the entrypoint's business. The worker is unref'd — an idle one doesn't hold the process.
export interface CleanupProcess {
  start(): void;
  stop(): void;
}

// The infrastructure module: every concrete adapter and repository. Nothing outside composition/ constructs these —
// the layers see the ports (arch-bnd-05).
export interface InfrastructureModule {
  /** the process's one logger (arch-rel-02); every subsystem takes a `child` of it */
  logger: Logger;
  uploads: FsUploadsRepository;
  animations: FsAnimationsRepository;
  imageInfo: LibImageInfoAdapter;
  animationAssembly: LibAnimationAssemblyAdapter;
  clock: SystemClockAdapter;
  /** one frame of the graph off the main thread — the queue in front of the render worker */
  renderFrame: RenderFrame;
  cleanup: CleanupProcess;
}

const startCleanupProcess = (log: Logger): CleanupProcess => {
  let worker: Worker | null = null;

  return {
    start: () => {
      if (worker) return;
      const started = new Worker(new URL("../entrypoints/cleanup.entrypoint.ts", import.meta.url));
      started.unref();
      started.addEventListener("error", (event) => log.error("cleanup worker failed:", event.message));
      started.addEventListener("close", () => {
        if (worker === started) worker = null;
      });
      worker = started;
    },
    stop: () => {
      worker?.terminate();
      worker = null;
    },
  };
};

export function buildInfrastructure(config: Config): InfrastructureModule {
  // one logger of the process, created before anything that can log (arch-rel-02)
  const logger = new ConsoleLoggerAdapter("server");
  const uploads = new FsUploadsRepository({
    dir: config.uploadsDir,
    maxTotalBytes: config.uploadsMaxTotalBytes,
    log: logger.child("uploads"),
  });
  const animations = new FsAnimationsRepository(config.uploadsDir);
  const clock = new SystemClockAdapter();

  // the worker reads its own settings from `process.env` (loadConfig) — the config picked here is the one it gets,
  // so a test's uploads dir and cap reach it too
  const render = createRenderQueue(renderWorkerUrl, {
    env: {
      ...(Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== undefined)) as Record<string, string>),
      UPLOADS_DIR: config.uploadsDir,
      RENDER_MAX_LAYERS: String(config.renderMaxLayers),
    },
    // a worker stuck in a pixel loop never replies: the deadline fails the request and replaces it
    timeoutMs: config.renderTimeoutMs,
    log: logger.child("render"),
  });

  // the presentation's port to the rendering: one frame at a time, in the queue in front of the worker
  const renderFrame: RenderFrame = ({ graph, outPath }) => render({ graph, outPath });

  return {
    logger,
    uploads,
    animations,
    imageInfo: new LibImageInfoAdapter(),
    animationAssembly: new LibAnimationAssemblyAdapter(),
    clock,
    renderFrame,
    cleanup: startCleanupProcess(logger.child("cleanup")),
  };
}
