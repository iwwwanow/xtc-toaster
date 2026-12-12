// The disk sweep off the main thread: the first run at once, then every `intervalMs`. A failed run is logged and the
// cycle goes on. Must stay codec-free — the process holds no canvas (a second worker that loads it crashes bun).
import type { CleanupUploadsUseCase } from "server/application";

type CleanupLog = Pick<Console, "log" | "error">;

export type CleanupWorkerOptions = {
  cleanup: CleanupUploadsUseCase;
  intervalMs: number;
  log: CleanupLog;
};

export type CleanupWorker = { stop(): void };

export const startCleanupWorker = ({ cleanup, intervalMs, log }: CleanupWorkerOptions): CleanupWorker => {
  const sweep = () =>
    cleanup
      .execute()
      .then(({ uploads, frames }) => {
        if (uploads > 0) log.log(`uploads: ${uploads} expired removed`);
        if (frames > 0) log.log(`animations: ${frames} leftover frame sequences removed`);
      })
      .catch((error) => log.error("cleanup failed", error));

  void sweep();
  const timer = setInterval(sweep, intervalMs);
  timer.unref(); // the timer alone doesn't keep the worker's process alive

  return { stop: () => clearInterval(timer) };
};
