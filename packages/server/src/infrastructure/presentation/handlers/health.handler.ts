import type { ClockPort } from "server/application";

// Liveness of the process's event loop (arch-rel-08): the heartbeat ticks on a plain interval, so a stalled loop stops
// ticking and `/healthz` goes 503 with the age of the last tick. It answers "the thread runs", not "a render is
// progressing" — a stuck render worker is the queue's deadline (render-queue.worker.ts).
export type HealthMonitorOptions = {
  /** a gap between ticks longer than this is a stalled loop */
  maxLagMs: number;
  intervalMs: number;
  clock: ClockPort;
};

export type HealthMonitor = {
  start(): void;
  stop(): void;
  handle(): Response;
};

export const createHealthMonitor = ({ maxLagMs, intervalMs, clock }: HealthMonitorOptions): HealthMonitor => {
  let lastTick = clock.now();
  let timer: ReturnType<typeof setInterval> | undefined;

  return {
    start: () => {
      timer ??= setInterval(() => {
        lastTick = clock.now();
      }, intervalMs);
    },
    stop: () => {
      clearInterval(timer);
      timer = undefined;
    },
    handle: () => {
      const staleFor = clock.now() - lastTick;
      if (staleFor > maxLagMs) return new Response(`stale for ${staleFor}ms`, { status: 503 });
      return new Response("ok");
    },
  };
};
