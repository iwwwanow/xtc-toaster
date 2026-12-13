import type { Server, ServerWebSocket, WebSocketHandler } from "bun";
import { ClientMessageSchema, graphIssueFromZod, RequestIdSchema } from "@xtc-toaster/contract";
import type { RenderErrorMessage, ServerMessage, ToastGraph } from "@xtc-toaster/contract";
import { GraphError } from "server/domain";
import type { ExportAnimationUseCase } from "server/application";

// Renders run in a worker and can't be aborted → per connection one render
// runs, at most one waits; a newer message replaces the waiting one. A render-animation is one long entry:
// a render sent during it waits, and a later message replaces a waiting render-animation — the client sends
// nothing while it exports.
export type WsData = {
  busy: boolean;
  pending: string | null;
};

export const initialWsData = (): WsData => ({ busy: false, pending: null });

// GET /ws — the handshake: the connection's data, and the message handler in createWsHandler, come from this file
export const upgradeWs = (req: Request, server: Server<WsData>): Response | undefined =>
  server.upgrade(req, { data: initialWsData() })
    ? undefined
    : new Response("websocket upgrade expected", { status: 400 });

// One render of the graph off the main thread — the render queue in front of the worker (render.worker.ts): the png
// back, or none when `outPath` is given (an animation frame). The queue and its knobs are assembled in composition/.
export type RenderFrame = (request: {
  graph: ToastGraph;
  outPath?: string;
}) => Promise<{ width: number; height: number; png?: string }>;

export type WsOptions = {
  render: RenderFrame;
  exportAnimation: ExportAnimationUseCase;
};

type RenderError = Omit<RenderErrorMessage, "type">;

const readRequestId = (raw: unknown): number | null => {
  const requestId = (raw as { requestId?: unknown } | null)?.requestId;
  return RequestIdSchema.safeParse(requestId).success ? (requestId as number) : null;
};

// nodes[i] in a zod path → the id the client sent for that node, if any
const readNodeId = (raw: unknown, path: PropertyKey[]): string | undefined => {
  if (path[0] !== "graph" || path[1] !== "nodes" || typeof path[2] !== "number") return undefined;
  const id = (raw as { graph: { nodes: Array<{ id?: unknown }> } }).graph.nodes[path[2]]?.id;
  return typeof id === "string" ? id : undefined;
};

type Send = (message: ServerMessage) => void;

const handleMessage = async (text: string, send: Send, options: WsOptions): Promise<ServerMessage> => {
  const error = (e: RenderError): ServerMessage => ({ type: "render-error", ...e });

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return error({ requestId: null, key: "error.invalid_message" });
  }

  const requestId = readRequestId(raw);
  const parsed = ClientMessageSchema.safeParse(raw);
  if (!parsed.success) {
    const { issues } = parsed.error;
    const versionMismatch = issues.some(({ path }) => path[0] === "graph" && path[1] === "version");
    if (versionMismatch) return error({ requestId, key: "error.version_mismatch" });

    // a link rule of validateGraph (a cycle, two links into one input): the schema's superRefine names the key and the
    // node — the same render-error the render use case would give, only before the graph ever reaches a worker
    const issue = graphIssueFromZod(parsed.error);
    if (issue)
      return error({
        requestId,
        ...(issue.nodeId && { nodeId: issue.nodeId }),
        key: issue.key,
        ...(issue.params && { params: issue.params }),
      });

    const [{ path }] = issues as [(typeof issues)[number]];
    const nodeId = readNodeId(raw, path);
    return error({ requestId, ...(nodeId && { nodeId }), key: "error.invalid_graph", params: { path: path.join(".") } });
  }

  const { graph } = parsed.data;
  try {
    if (parsed.data.type === "render-animation") {
      // the url is the ws contract's business; the file's name comes from the use case
      const { name } = await options.exportAnimation.execute({
        graph,
        onFrame: (frame, frames) => send({ type: "animation-progress", requestId: parsed.data.requestId, frame, frames }),
      });
      return { type: "animation-rendered", requestId: parsed.data.requestId, url: `/api/animations/${name}` };
    }
    const { width, height, png } = await options.render({ graph });
    // never without png: no outPath
    return { type: "rendered", requestId: parsed.data.requestId, width, height, png: png! };
  } catch (e) {
    if (e instanceof GraphError)
      return error({
        requestId,
        ...(e.nodeId && { nodeId: e.nodeId }),
        key: e.key,
        ...(e.options.params && { params: e.options.params }),
      });
    return error({ requestId, key: "error.render_failed" });
  }
};

type Handle = (text: string, send: Send) => Promise<ServerMessage>;
type Socket = Pick<ServerWebSocket<WsData>, "data" | "readyState" | "send">;

const drain = async (ws: Socket, handle: Handle) => {
  if (ws.data.busy) return;
  ws.data.busy = true;
  try {
    while (ws.data.pending !== null) {
      const text = ws.data.pending;
      ws.data.pending = null;
      // the client may be gone — its response is lost, server is stateless
      const send = (message: ServerMessage) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
      };
      send(await handle(text, send));
    }
  } finally {
    ws.data.busy = false;
  }
};

// a newer message replaces the waiting one; starts draining if idle
export const enqueue = (ws: Socket, text: string, handle: Handle): void => {
  ws.data.pending = text;
  void drain(ws, handle);
};

export const createWsHandler = (options: WsOptions): WebSocketHandler<WsData> => ({
  data: initialWsData(),
  message(ws, message) {
    const text = typeof message === "string" ? message : message.toString();
    enqueue(ws, text, (t, send) => handleMessage(t, send, options));
  },
});