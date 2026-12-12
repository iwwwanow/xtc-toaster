import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { ServerMessage, ToastGraph } from "@xtc-toaster/contract";
import { reconnectDelay, WsRenderSocketAdapter, wsUrl } from "./ws-render-socket.adapter";
import type { SocketFactory } from "./ws-render-socket.adapter";

describe("reconnectDelay", () => {
  test("1 → 2 → 4 → … capped at 10 s", () => {
    expect([0, 1, 2, 3, 4, 5].map(reconnectDelay)).toEqual([
      1000, 2000, 4000, 8000, 10_000, 10_000,
    ]);
  });
});

describe("wsUrl", () => {
  test("same origin, wss behind https", () => {
    expect(wsUrl({ protocol: "http:", host: "localhost:5173" })).toBe(
      "ws://localhost:5173/ws",
    );
    expect(wsUrl({ protocol: "https:", host: "xtc.example" })).toBe(
      "wss://xtc.example/ws",
    );
  });
});

const graph = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [],
  edges: [],
});

const fake = () => {
  const sent: unknown[] = [];
  const socket = {
    send: (data: string) => sent.push(JSON.parse(data)),
  } as unknown as WebSocket;
  const factory: SocketFactory = () => socket;
  return { socket, sent, factory };
};

describe("WsRenderSocketAdapter", () => {
  test("one id counter for renders and exports — an answer under an older id is stale", () => {
    const { sent, factory } = fake();
    const adapter = new WsRenderSocketAdapter("ws://x", factory);
    adapter.connect({ open() {}, close() {}, message() {} });

    expect(adapter.render(graph())).toBe(1);
    expect(adapter.renderAnimation(graph())).toBe(2);
    expect(sent).toEqual([
      { type: "render", requestId: 1, graph: graph() },
      { type: "render-animation", requestId: 2, graph: graph() },
    ]);
  });

  test("a message is parsed and handed over as the contract has it", () => {
    const { socket, factory } = fake();
    const messages: ServerMessage[] = [];
    const adapter = new WsRenderSocketAdapter("ws://x", factory);
    adapter.connect({
      open() {},
      close() {},
      message: (message) => messages.push(message),
    });

    socket.onmessage?.({
      data: JSON.stringify({
        type: "rendered",
        requestId: 1,
        width: 2,
        height: 3,
        png: "AAAA",
      }),
    } as MessageEvent);

    expect(messages).toEqual([
      { type: "rendered", requestId: 1, width: 2, height: 3, png: "AAAA" },
    ]);
  });
});
