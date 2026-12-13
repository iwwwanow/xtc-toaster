import { describe, expect, test } from "bun:test";
import type { ClockPort } from "server/application";
import { createHealthMonitor } from "./health.handler";

// a clock the test moves by hand: no sleeping for a stalled loop
const clock = (start = 1_000_000) => {
  let now = start;
  const port: ClockPort = { now: () => now };
  return { port, advance: (ms: number) => void (now += ms) };
};

describe("health monitor", () => {
  test("a fresh heartbeat → 200", async () => {
    const { port } = clock();
    const health = createHealthMonitor({ maxLagMs: 5_000, intervalMs: 1_000, clock: port });
    const response = health.handle();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("ok");
  });

  test("the heartbeat older than the limit → 503, the age in the text", async () => {
    const { port, advance } = clock();
    const health = createHealthMonitor({ maxLagMs: 5_000, intervalMs: 1_000, clock: port });
    advance(5_001);
    const response = health.handle();
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("stale for 5001ms");
  });

  test("right at the limit it is still alive — no jitter false alarm", () => {
    const { port, advance } = clock();
    const health = createHealthMonitor({ maxLagMs: 5_000, intervalMs: 1_000, clock: port });
    advance(5_000);
    expect(health.handle().status).toBe(200);
  });

  test("a running interval moves the heartbeat forward", async () => {
    const { port, advance } = clock();
    const health = createHealthMonitor({ maxLagMs: 5_000, intervalMs: 5, clock: port });
    health.start();
    try {
      advance(5_001); // stale on the clock, but the interval ticks on the real one…
      await new Promise((resolve) => setTimeout(resolve, 12));
      // …and each tick reads the clock again: the last tick is the advanced `now`, so no lag
      expect(health.handle().status).toBe(200);
    } finally {
      health.stop();
    }
  });

  test("stopped — the heartbeat stops moving and the response goes stale", async () => {
    const { port, advance } = clock();
    const health = createHealthMonitor({ maxLagMs: 100, intervalMs: 5, clock: port });
    health.start();
    await new Promise((resolve) => setTimeout(resolve, 12));
    health.stop();
    advance(101);
    expect(health.handle().status).toBe(503);
  });
});
