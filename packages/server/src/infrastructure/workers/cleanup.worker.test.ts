import { describe, expect, test } from "bun:test";
import type { CleanupUploadsUseCase } from "server/application";
import { startCleanupWorker } from "./cleanup.worker";

// the worker only needs `execute`; the use case itself is tested apart
const cleanup = (execute: () => Promise<{ uploads: number; frames: number }>) =>
  ({ execute }) as unknown as CleanupUploadsUseCase;

const log = () => {
  const lines: string[] = [];
  const errors: unknown[] = [];
  return {
    log: { log: (line: string) => void lines.push(line), error: (...args: unknown[]) => void errors.push(args) },
    lines,
    errors,
  };
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("cleanup worker", () => {
  test("the first sweep runs at once, before the interval", async () => {
    let runs = 0;
    const logger = log();
    const worker = startCleanupWorker({
      cleanup: cleanup(async () => {
        runs++;
        return { uploads: 2, frames: 1 };
      }),
      intervalMs: 60_000,
      log: logger.log,
    });
    await sleep(5);
    worker.stop();

    expect(runs).toBe(1);
    expect(logger.lines).toEqual(["uploads: 2 expired removed", "animations: 1 leftover frame sequences removed"]);
  });

  test("a failed sweep is logged and the cycle goes on", async () => {
    let runs = 0;
    const logger = log();
    const worker = startCleanupWorker({
      cleanup: cleanup(async () => {
        runs++;
        if (runs === 1) throw new Error("disk gone");
        return { uploads: 0, frames: 0 };
      }),
      intervalMs: 5,
      log: logger.log,
    });
    await sleep(40);
    worker.stop();

    expect(runs).toBeGreaterThan(1);
    expect(logger.errors.length).toBe(1);
  });

  test("stopped — no sweep after", async () => {
    let runs = 0;
    const worker = startCleanupWorker({
      cleanup: cleanup(async () => {
        runs++;
        return { uploads: 0, frames: 0 };
      }),
      intervalMs: 5,
      log: log().log,
    });
    await sleep(20);
    worker.stop();
    const afterStop = runs;
    await sleep(20);
    expect(runs).toBe(afterStop);
  });
});
