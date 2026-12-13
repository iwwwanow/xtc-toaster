// Render worker: the whole render (the plan, the pixel ops, the png encoding) off the main thread, see
// render-queue.worker.ts. The worker builds nothing itself — the entrypoint hands it the assembled use case deps.
import { RenderUseCase } from "server/application";
import type { RenderUseCaseDeps } from "server/application";
import { GraphError } from "server/domain";
import type { RenderReply, RenderRequest } from "./render-queue.worker";

declare const self: Worker;

export const startRenderWorker = (deps: RenderUseCaseDeps): void => {
  const render = new RenderUseCase(deps);

  self.onmessage = async ({ data: { graph, outPath } }: MessageEvent<RenderRequest>) => {
    let reply: RenderReply;
    try {
      const { data, width, height } = await render.execute(graph);
      // the scenario gives pixels; the codec is I/O, so the adapter around it encodes and delivers
      const { encodePng } = await import("@xtc-toaster/lib/infrastructure");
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
};
