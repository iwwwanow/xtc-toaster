// TODO: аналогично. почему это отдельный модуль?
import { CleanupUploadsUseCase } from "server/application";
import { SystemClockAdapter } from "server/infrastructure/adapters";
import {
  FsAnimationsFiles,
  FsUploadsFiles,
} from "server/infrastructure/repositories";
import type { Config } from "../config";

// The cleanup worker's assembly: the codec-free halves of the repositories, no canvas / ffmpeg. Nothing reachable
// from here imports `@xtc-toaster/lib/infrastructure` statically — a second worker that loads canvas crashes bun
// (NAPI fatal error). The codec modules load lazily on first use where they are actually needed.
export const buildCleanup = (config: Config): CleanupUploadsUseCase =>
  new CleanupUploadsUseCase({
    uploads: new FsUploadsFiles(config.uploadsDir),
    animations: new FsAnimationsFiles(config.uploadsDir),
    clock: new SystemClockAdapter(),
    uploadsTtlMs: config.uploadsTtlMs,
    framesTtlMs: config.framesTtlMs,
  });
