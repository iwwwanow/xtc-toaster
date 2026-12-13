import type { ServerConfig } from "@xtc-toaster/contract";
import type { ExportAnimationUseCase, FindAnimationUseCase, SaveUploadUseCase } from "server/application";
import { createAnimationHandler, createStaticHandler, createUploadHandler } from "../handlers";
import type { HealthMonitor } from "../handlers";
import { notFound } from "../utils";
import { createWsHandler, upgradeWs } from "./ws.transport";
import type { RenderFrame } from "./ws.transport";

// Bun.serve: the server's lifecycle and its whole route table — HTTP routes, the ws upgrade, the static fallback.
// What ws does with the connection (its data, its messages) is ws.transport.ts.
export type BunServerOptions = {
  port: number;
  hostname?: string;
  /** GET /healthz: the liveness of the main thread */
  health: HealthMonitor;
  /** GET /api/config: the caps the web reads at start */
  serverConfig: ServerConfig;
  /** POST /api/images: the picture's bytes in, its size out */
  saveUpload: SaveUploadUseCase;
  /** ws: one frame of the graph, off the main thread */
  render: RenderFrame;
  /** ws: the graph's animation → a clip on disk */
  exportAnimation: ExportAnimationUseCase;
  /** GET /api/animations/:name: a rendered clip by the name its url ends with */
  findAnimation: FindAnimationUseCase;
  // the web build; without it (dev) the vite dev server serves the page
  staticDir?: string;
};

export const createBunServer = async ({
  port,
  hostname,
  health,
  serverConfig,
  saveUpload,
  render,
  exportAnimation,
  findAnimation,
  staticDir,
}: BunServerOptions) =>
  Bun.serve({
    port,
    hostname,
    routes: {
      "/healthz": health.handle,
      // the static settings the editor needs before its first render; before the build fallback, so a stale build
      // can't shadow it
      "/api/config": () => Response.json(serverConfig),
      "/api/images": {
        POST: createUploadHandler(saveUpload),
      },
      // a rendered gif / mp4, by the url of its animation-rendered message
      "/api/animations/:name": {
        GET: createAnimationHandler(findAnimation),
      },
      "/ws": upgradeWs,
    },
    websocket: createWsHandler({ render, exportAnimation }),
    fetch: staticDir ? createStaticHandler(staticDir) : () => notFound(),
  });
