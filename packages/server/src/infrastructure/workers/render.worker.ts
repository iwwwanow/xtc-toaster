// Render worker: the whole render (runGraph + png encoding) off the main thread, see render-queue.ts
import type { ErrorKey, ErrorParams, NodeId, ToastGraph } from "@xtc-toaster/contract";
import { encodePng } from "@xtc-toaster/lib/infrastructure";
import { GraphError, runGraph } from "server/application";
import { loadUpload } from "../repositories";

// `outPath` — the png goes to that file (a frame of an animation), not back in the reply
export type RenderRequest = { graph: ToastGraph; uploadsDir: string; maxLayers: number; outPath?: string };
export type RenderReply =
  | { width: number; height: number; png?: string } // base64; none with `outPath`
  | { error: { key: ErrorKey; params?: ErrorParams; nodeId?: NodeId } };

declare const self: Worker;

self.onmessage = async ({ data: { graph, uploadsDir, maxLayers, outPath } }: MessageEvent<RenderRequest>) => {
  let reply: RenderReply;
  try {
    const { data, width, height } = await runGraph(
      graph,
      (imageId) => loadUpload(uploadsDir, imageId),
      maxLayers,
    );
    // the scenario gives pixels; the codec is I/O, so the adapter around it encodes and delivers
    const png = encodePng(data, { width, height });
    if (outPath) await Bun.write(outPath, png);
    reply = outPath ? { width, height } : { width, height, png: png.toString("base64") };
  } catch (e) {
    // the key crosses the worker boundary, not the text (arch-txt-02)
    reply =
      e instanceof GraphError
        ? { error: { key: e.key, ...(e.options.params && { params: e.options.params }), ...(e.nodeId && { nodeId: e.nodeId }) } }
        : { error: { key: "error.render_failed" } };
  }
  self.postMessage(reply);
};
