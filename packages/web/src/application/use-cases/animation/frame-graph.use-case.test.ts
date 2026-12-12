import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";
import { FrameGraphUseCase } from "./frame-graph.use-case";

const frameGraph = new FrameGraphUseCase();

describe("frameGraph", () => {
  test("keeps only what the picture depends on", () => {
    const graph: ToastGraph = {
      version: TOAST_GRAPH_VERSION,
      nodes: [
        { id: "in", type: "input", data: { imageId: null } },
        { id: "m", type: "move", data: { x: 1, y: 2 } },
        {
          id: "a",
          type: "animation",
          data: { fps: 24, frames: 2, tracks: [{ id: "t", keys: [] }] },
        },
        { id: "v", type: "value", data: { value: 5 } },
        { id: "out", type: "output", data: {} },
      ],
      edges: [
        { id: "1", source: "in", target: "m" },
        { id: "2", source: "m", target: "out" },
        {
          id: "3",
          source: "m",
          sourceHandle: "x",
          target: "a",
          targetHandle: "t",
        },
        { id: "4", source: "m", sourceHandle: "y", target: "v" },
      ],
      export: { format: "mp4" },
    };
    const stripped = frameGraph.execute(graph);
    expect(stripped.nodes.map(({ id }) => id)).toEqual(["in", "m", "out"]);
    expect(stripped.edges.map(({ id }) => id)).toEqual(["1", "2"]);
    // export settings change no picture — no render for them
    expect(stripped).not.toHaveProperty("export");
  });
});
