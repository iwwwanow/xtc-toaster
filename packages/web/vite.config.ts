import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin } from "vite";
import { favicon } from "./favicon/favicon";

// one origin: relative /api and /ws, in dev proxied to the bun server (host:port, docker compose: server:3000)
const SERVER = process.env.SERVER_HOST ?? "localhost:3000";

// debug: DEBUG_IMAGE=<path from the repo root> → the page uploads it on open (dev server only)
const DEBUG_IMAGE = process.env.DEBUG_IMAGE || null;
const DEBUG_IMAGE_URL = "/debug-image";

// debug: ?toast=<name> → the page imports a toast on open (dev server only) — test graphs without building
// them by hand: tests/toasts/<name>.json, or a preset by its directory name — packages/toasts/src/toasts/<name>/toast.json
// (?toast=toast-1_degas). The list — tests/toasts/README.md
const TOASTS_DIR = resolve(import.meta.dirname, "../../tests/toasts");
const PRESETS_DIR = resolve(import.meta.dirname, "../toasts/src/toasts");
const DEBUG_TOAST_URL = "/debug-toast";
// debug: ?menu → a page with every toast above by name (dev server only)
const DEBUG_TOASTS_URL = "/debug-toasts";

// the release version, shown in the ui: the docker job passes the semantic-release tag (Dockerfile ARG); anything else — "dev"
const APP_VERSION = process.env.APP_VERSION || "dev";

const debugImage = (path: string | null): Plugin => ({
  name: "debug-image",
  apply: "serve",
  config: () => ({ define: { "import.meta.env.DEBUG_IMAGE_URL": JSON.stringify(path && DEBUG_IMAGE_URL) } }),
  configureServer(server) {
    if (path === null) return;
    const file = resolve(import.meta.dirname, "../..", path);
    server.middlewares.use(DEBUG_IMAGE_URL, async (_req, res) => res.end(await readFile(file)));
  },
});

const debugToasts = (): Plugin => ({
  name: "debug-toasts",
  apply: "serve",
  config: () => ({
    define: {
      "import.meta.env.DEBUG_TOAST_URL": JSON.stringify(DEBUG_TOAST_URL),
      "import.meta.env.DEBUG_TOASTS_URL": JSON.stringify(DEBUG_TOASTS_URL),
    },
  }),
  configureServer(server) {
    // the ?menu page: every test toast and preset by name — the same names `?toast=` takes. Registered before
    // DEBUG_TOAST_URL: connect matches by prefix, and `/debug-toast` is a prefix of `/debug-toasts`
    server.middlewares.use(DEBUG_TOASTS_URL, async (_req, res) => {
      const toasts = (await readdir(TOASTS_DIR))
        .filter((name) => name.endsWith(".json"))
        .map((name) => name.slice(0, -".json".length));
      const presets = (await readdir(PRESETS_DIR, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => name);
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ toasts: toasts.sort(), presets: presets.sort() }));
    });
    server.middlewares.use(DEBUG_TOAST_URL, async (req, res) => {
      // a path of its own only (`/debug-toasts` reaches here as `s`)
      const name = req.url?.match(/^\/([\w-]+)$/)?.[1] ?? "";
      const file = name
        ? await readFile(resolve(TOASTS_DIR, `${name}.json`))
            .catch(() => readFile(resolve(PRESETS_DIR, name, "toast.json")))
            .catch(() => null)
        : null;
      if (file) return res.end(file);
      res.statusCode = 404;
      res.end();
    });
  },
});

export default defineConfig({
  define: { "import.meta.env.APP_VERSION": JSON.stringify(APP_VERSION) },
  resolve: { tsconfigPaths: true },
  plugins: [svelte(), debugImage(DEBUG_IMAGE), debugToasts(), favicon(resolve(import.meta.dirname, "favicon/favicon.svg"))],
  server: {
    proxy: {
      "/api": `http://${SERVER}`,
      "/ws": { target: `ws://${SERVER}`, ws: true },
    },
  },
});
