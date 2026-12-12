import { ServerMessageSchema } from "@xtc-toaster/contract";
import type { ClientMessage, ServerMessage, ToastGraph } from "@xtc-toaster/contract";
import type {
  RenderSocketHandlers,
  RenderSocketPort,
} from "web/application";

const RECONNECT_MAX_MS = 10_000;

// 1 → 2 → 4 → … capped at 10 s
export const reconnectDelay = (attempt: number) =>
  Math.min(1000 * 2 ** attempt, RECONNECT_MAX_MS);

// one origin with the server — no build env
export const wsUrl = ({ protocol, host }: Pick<Location, "protocol" | "host">) =>
  `${protocol === "https:" ? "wss:" : "ws:"}//${host}/ws`;

// what the adapter opens — a WebSocket of the browser, or a fake in a test
export type SocketFactory = (url: string) => WebSocket;

// The render socket: one connection that reconnects by itself, and one id counter for renders and exports alike — an
// answer under an older id is told apart from the last request's by the caller
export class WsRenderSocketAdapter implements RenderSocketPort {
  private socket: WebSocket | null = null;
  private attempt = 0;
  private lastRequestId = 0;

  constructor(
    private readonly url: string,
    private readonly open: SocketFactory = (url) => new WebSocket(url),
  ) {}

  connect(handlers: RenderSocketHandlers): void {
    const connect = () => {
      const socket = this.open(this.url);
      socket.onopen = () => {
        this.attempt = 0;
        handlers.open();
      };
      socket.onclose = () => {
        handlers.close();
        setTimeout(connect, reconnectDelay(this.attempt++));
      };
      socket.onmessage = ({ data }) => {
        let raw: unknown;
        try {
          raw = JSON.parse(data);
        } catch {
          return console.error("invalid server message", data);
        }
        const parsed = ServerMessageSchema.safeParse(raw);
        if (!parsed.success)
          return console.error("invalid server message", raw, parsed.error);
        handlers.message(parsed.data);
      };
      this.socket = socket;
    };

    connect();
  }

  render(graph: ToastGraph): number {
    return this.request((requestId) => ({ type: "render", requestId, graph }));
  }

  renderAnimation(graph: ToastGraph): number {
    return this.request((requestId) => ({
      type: "render-animation",
      requestId,
      graph,
    }));
  }

  private request(message: (requestId: number) => ClientMessage): number {
    const requestId = ++this.lastRequestId;
    this.socket?.send(JSON.stringify(message(requestId)));
    return requestId;
  }
}
