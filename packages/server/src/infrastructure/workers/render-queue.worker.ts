// A render (pixel loops + png encoding) blocks its thread for seconds. It runs in a worker, so the
// event loop stays free and ws messages reach the per-connection queue while a render goes
// (latest-wins, ws.ts). One worker for the whole process: native canvas crashes bun once a second
// worker uses it. Renders of different connections wait in line — journal/backlog/2026-10-11_render-pipeline-evolution.md
import type { ErrorKey, ErrorParams, NodeId, ToastGraph } from "@xtc-toaster/contract";
import type { Logger } from "server/application";
import { GraphError } from "server/domain";

// the ws contract: a graph, and where the png goes — a file (an animation frame) or back in the reply
export type RenderRequest = { graph: ToastGraph; outPath?: string };
export type RenderReply =
  | { width: number; height: number; png?: string } // base64; none with `outPath`
  | { error: { key: ErrorKey; params?: ErrorParams; nodeId?: NodeId } };

type Rendered = Exclude<RenderReply, { error: unknown }>;

export type RenderQueueOptions = {
  /** the worker's `process.env`: it reads its own settings from it (uploads dir, layer cap); unset — inherits */
  env?: Record<string, string>;
  /** silence on a render this long is a stuck worker: the render fails and the worker is thrown away */
  timeoutMs: number;
  log: Logger;
};

// `createRenderQueue(workerUrl, { env, timeoutMs, log })` — one render at a time, in call order.
export const createRenderQueue = (workerUrl: URL, { env, timeoutMs, log }: RenderQueueOptions) => {
  let worker: Worker | null = null;
  let failRender: ((reason: Error) => void) | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  // A dead worker never replies: forget it — the next render starts a fresh one — and fail the render
  // in flight, or it holds the line forever. The close after terminate() finds the worker already forgotten.
  const discard = (dead: Worker, message: string) => {
    if (worker !== dead) return;
    worker = null;
    log.error(`render worker gone: ${message}`);
    failRender?.(new Error(message));
  };

  const startWorker = () => {
    log.info("render worker started");
    const started = new Worker(workerUrl, env && { env });
    started.unref(); // an idle worker doesn't keep the process alive
    started.addEventListener("error", (event) => {
      discard(started, event.message);
      started.terminate();
    });
    started.addEventListener("close", () => discard(started, "render worker exited"));
    return started;
  };

  // The deadline counts from the moment the render starts, not from the request: waiting in line behind another
  // connection's render is not a stuck one. A worker that outlives its deadline is killed and forgotten; the next
  // render raises a fresh one.
  const run = (request: RenderRequest) =>
    new Promise<Rendered>((resolve, reject) => {
      const started = (worker ??= startWorker());
      let timer: ReturnType<typeof setTimeout> | undefined;

      const settle = () => {
        clearTimeout(timer);
        timer = undefined;
      };

      failRender = (reason) => {
        settle();
        reject(reason);
      };

      started.onmessage = ({ data: reply }: MessageEvent<RenderReply>) => {
        settle();
        if (!("error" in reply)) return resolve(reply);
        const { key, params, nodeId } = reply.error;
        reject(new GraphError(key, { params, nodeId }));
      };

      timer = setTimeout(() => {
        log.error(`render timed out after ${timeoutMs}ms — the worker is killed and replaced`);
        // not discard(): that fails the render with the worker's own message, and the close after terminate()
        // must find the worker already forgotten
        failRender = null;
        settle();
        if (worker === started) worker = null;
        started.terminate();
        reject(new GraphError("error.render_timeout"));
      }, timeoutMs);

      started.postMessage(request);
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
