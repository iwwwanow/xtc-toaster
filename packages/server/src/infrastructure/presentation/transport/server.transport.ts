import type { ExportAnimationUseCase, FindAnimationUseCase, SaveUploadUseCase } from "../../../application";
import { createStaticHandler, createUploadHandler } from "../handlers";
import { createWsHandler, initialWsData } from "./ws.transport";
import type { RenderFrame } from "./ws.transport";

export type ServerOptions = {
  port: number;
  hostname?: string;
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

const notFound = () => new Response("not found", { status: 404 });

export const createServer = async ({
  port,
  hostname,
  saveUpload,
  render,
  exportAnimation,
  findAnimation,
  staticDir,
}: ServerOptions) =>
  Bun.serve({
    port,
    hostname,
    routes: {
      "/healthz": new Response("ok"),
      "/api/images": {
        POST: createUploadHandler(saveUpload),
      },
      // a rendered gif / mp4, by the url of its animation-rendered message
      "/api/animations/:name": {
        GET: async (req) => {
          const found = await findAnimation.execute(req.params.name);
          return found ? new Response(found.body, { headers: { "content-type": found.contentType } }) : notFound();
        },
      },
      "/ws": (req, server) =>
        server.upgrade(req, { data: initialWsData() })
          ? undefined
          : new Response("websocket upgrade expected", { status: 400 }),
    },
    websocket: createWsHandler({ render, exportAnimation }),
    fetch: staticDir ? createStaticHandler(staticDir) : notFound,
  });