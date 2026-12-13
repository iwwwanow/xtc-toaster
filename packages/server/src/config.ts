// The settings of the process: the one place that reads `process.env` (arch-rel-01). Parsed once at the start and
// passed down, so a typo fails the start instead of turning into a `NaN` in the middle of a request.
import { resolve } from "node:path";

// the caps' fallbacks for an unset env; prod sets its own (measured)
export const RENDER_MAX_LAYERS_DEFAULT = 4;
export const RENDER_MAX_FRAMES_DEFAULT = 48;

// a frame sequence untouched this long outlived its job only when the process died mid-render: a live job writes a
// frame every few seconds
const FRAMES_TTL_MS = 15 * 60_000;
const CLEANUP_INTERVAL_MS = 3_600_000;

// the heartbeat of the main thread: a tick a second, `/healthz` goes 503 once the gaps pass the limit
const HEALTH_INTERVAL_MS = 1_000;
const HEALTH_MAX_LAG_DEFAULT = 5_000;
// a render of a 2 MP picture takes seconds; a minute of silence is a stuck worker, not a slow one
const RENDER_TIMEOUT_DEFAULT = 60_000;

export type Config = {
  port: number;
  hostname: string;
  // unset in dev: vite serves the page
  staticDir?: string;
  uploadsDir: string;
  uploadsMaxTotalBytes: number;
  // how long an upload lives; expired / evicted pictures give the usual `image not found`
  uploadsTtlMs: number;
  // a frame sequence untouched this long outlived its job — the process died mid-render
  framesTtlMs: number;
  // how often expired uploads and leftover sequences are swept
  cleanupIntervalMs: number;
  // per render, over all layers nodes
  renderMaxLayers: number;
  // frames of one gif export; each costs a full render — the cap bounds how long one export holds the worker
  renderMaxFrames: number;
  // silence from the render worker this long is a stuck render: the worker is killed and the request fails
  renderTimeoutMs: number;
  // how stale the main thread's heartbeat may get before /healthz answers 503
  healthMaxLagMs: number;
  // how often the heartbeat ticks
  healthIntervalMs: number;
};

type Env = Record<string, string | undefined>;

// a typo in the env must not turn into NaN — NaN quota would evict every upload
const positive = (env: Env, name: string, fallback: number) => {
  const value = Number(env[name] || fallback); // empty — unset (compose passes ${VAR:-})
  if (!(value > 0)) throw new Error(`${name} must be a positive number, got "${env[name]}"`);
  return value;
};

export const loadConfig = (env: Env): Config => ({
  port: positive(env, "PORT", 3000),
  hostname: env.HOST || "0.0.0.0", // prod: 127.0.0.1 — network_mode: host, outside only through caddy
  staticDir: env.STATIC_DIR || undefined,
  uploadsDir: env.UPLOADS_DIR ?? resolve(import.meta.dirname, "../../../assets/uploads"),
  uploadsMaxTotalBytes: positive(env, "UPLOADS_MAX_TOTAL_MB", 512) * 1024 * 1024,
  uploadsTtlMs: positive(env, "UPLOADS_TTL_HOURS", 24) * 3_600_000,
  framesTtlMs: FRAMES_TTL_MS,
  cleanupIntervalMs: CLEANUP_INTERVAL_MS,
  renderMaxLayers: positive(env, "RENDER_MAX_LAYERS", RENDER_MAX_LAYERS_DEFAULT),
  renderMaxFrames: positive(env, "RENDER_MAX_FRAMES", RENDER_MAX_FRAMES_DEFAULT),
  renderTimeoutMs: positive(env, "RENDER_TIMEOUT_MS", RENDER_TIMEOUT_DEFAULT),
  healthMaxLagMs: positive(env, "HEALTH_MAX_LAG_MS", HEALTH_MAX_LAG_DEFAULT),
  healthIntervalMs: HEALTH_INTERVAL_MS,
});
