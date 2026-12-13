import { describe, expect, test } from "bun:test";
import { RENDER_MAX_FRAMES_DEFAULT, RENDER_MAX_LAYERS_DEFAULT, loadConfig } from "./config";

const HOUR = 3_600_000;

describe("loadConfig", () => {
  test("an empty env gives the defaults", () => {
    expect(loadConfig({})).toMatchObject({
      port: 3000,
      hostname: "0.0.0.0",
      staticDir: undefined,
      uploadsMaxTotalBytes: 512 * 1024 * 1024,
      uploadsTtlMs: 24 * HOUR,
      framesTtlMs: 15 * 60_000,
      cleanupIntervalMs: HOUR,
      renderMaxLayers: RENDER_MAX_LAYERS_DEFAULT,
      renderMaxFrames: RENDER_MAX_FRAMES_DEFAULT,
      renderTimeoutMs: 60_000,
      healthMaxLagMs: 5_000,
      healthIntervalMs: 1_000,
    });
  });

  test("the env overrides the numbers, empty counts as unset", () => {
    const config = loadConfig({
      PORT: "8080",
      HOST: "127.0.0.1",
      STATIC_DIR: "/app/web",
      UPLOADS_MAX_TOTAL_MB: "64",
      UPLOADS_TTL_HOURS: "2",
      RENDER_MAX_LAYERS: "8",
      RENDER_MAX_FRAMES: "",
      RENDER_TIMEOUT_MS: "90000",
      HEALTH_MAX_LAG_MS: "3000",
    });

    expect(config).toMatchObject({
      port: 8080,
      hostname: "127.0.0.1",
      staticDir: "/app/web",
      uploadsMaxTotalBytes: 64 * 1024 * 1024,
      uploadsTtlMs: 2 * HOUR,
      renderMaxLayers: 8,
      renderMaxFrames: RENDER_MAX_FRAMES_DEFAULT,
      renderTimeoutMs: 90_000,
      healthMaxLagMs: 3_000,
    });
  });

  test("a typo in a number fails the start instead of becoming NaN", () => {
    expect(() => loadConfig({ RENDER_MAX_LAYERS: "eight" })).toThrow(/RENDER_MAX_LAYERS/);
    expect(() => loadConfig({ UPLOADS_MAX_TOTAL_MB: "-1" })).toThrow(/UPLOADS_MAX_TOTAL_MB/);
    expect(() => loadConfig({ PORT: "0" })).toThrow(/PORT/);
  });
});
