// A render (pixel loops + png encoding) blocks its thread for seconds. It runs in a worker, so the
// event loop stays free and ws messages reach the per-connection queue while a render goes
// (latest-wins, ws.ts). One worker for the whole process: native canvas crashes bun once a second
// worker uses it. Renders of different connections wait in line — docs/backlog/2026-10-11_render-pipeline-evolution.md
import type { ErrorKey, ErrorParams, NodeId, ToastGraph } from "@xtc-toaster/contract";
import { GraphError } from "server/domain";

// the ws contract: a graph, and where the png goes — a file (an animation frame) or back in the reply
export type RenderRequest = { graph: ToastGraph; outPath?: string };
export type RenderReply =
  | { width: number; height: number; png?: string } // base64; none with `outPath`
  | { error: { key: ErrorKey; params?: ErrorParams; nodeId?: NodeId } };

type Rendered = Exclude<RenderReply, { error: unknown }>;

// `env` — the worker's process.env: it reads its own settings from it (uploads dir, layer cap); unset — inherits
export const createRenderQueue = (workerUrl: URL, env?: Record<string, string>) => {
  let worker: Worker | null = null;
  let failRender: ((reason: Error) => void) | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  // A dead worker never replies: forget it — the next render starts a fresh one — and fail the render
  // in flight, or it holds the line forever. The close after terminate() finds the worker already forgotten.
  const discard = (dead: Worker, message: string) => {
    if (worker !== dead) return;
    worker = null;
    failRender?.(new Error(message));
  };

  const startWorker = () => {
    const started = new Worker(workerUrl, env && { env });
    started.unref(); // an idle worker doesn't keep the process alive
    started.addEventListener("error", (event) => {
      discard(started, event.message);
      started.terminate();
    });
    started.addEventListener("close", () => discard(started, "render worker exited"));
    return started;
  };

  const run = (request: RenderRequest) =>
    new Promise<Rendered>((resolve, reject) => {
      worker ??= startWorker();
      failRender = reject;
      worker.onmessage = ({ data: reply }: MessageEvent<RenderReply>) => {
        if (!("error" in reply)) return resolve(reply);
        const { key, params, nodeId } = reply.error;
        reject(new GraphError(key, { params, nodeId }));
      };
      worker.postMessage(request);
    });

  // one render at a time, in call order
  return (request: RenderRequest): Promise<Rendered> => {
    const result = queue.then(() => run(request));
    queue = result.catch(() => {});
    return result;
  };
};

// the worker reads its settings itself (entrypoints/render.entrypoint.ts), so a request is the graph and the output only
export const renderWorkerUrl = new URL("../../entrypoints/render.entrypoint.ts", import.meta.url);
