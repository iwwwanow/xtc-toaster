import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";
import type { RenderSocketPort } from "../../ports";
import { RenderFrameUseCase } from "./render-frame.use-case";

const graph = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "out", type: "output", data: {} },
  ],
  edges: [{ id: "in-out", source: "in", target: "out" }],
});

const socket = (requestId = 7) => {
  const sent: ToastGraph[] = [];
  const repository: RenderSocketPort = {
    connect() {},
    render(graph) {
      sent.push(graph);
      return requestId;
    },
    renderAnimation() {
      return 0;
    },
  };
  return { repository, sent };
};

describe("renderFrame", () => {
  test("the graph goes to the socket once, under the id it answers with", () => {
    const toast = graph();
    const { repository, sent } = socket(7);
    expect(new RenderFrameUseCase(repository).execute(toast)).toBe(7);
    expect(sent).toEqual([toast]);
  });

  test("every frame is a request of its own — the id comes from the transport, not from the use case", () => {
    const fake = socket();
    let next = 10;
    const repository: RenderSocketPort = {
      ...fake.repository,
      render(graph) {
        fake.sent.push(graph);
        return ++next;
      },
    };
    const render = new RenderFrameUseCase(repository);
    expect(render.execute(graph())).toBe(11);
    expect(render.execute(graph())).toBe(12);
  });
});
