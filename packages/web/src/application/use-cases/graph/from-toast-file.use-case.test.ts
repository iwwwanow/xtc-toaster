import { describe, expect, test } from "bun:test";
import { toast2signac } from "@xtc-toaster/toasts";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode } from "@xtc-toaster/contract";
import { FlowMapper } from "../../mappers/flow.mapper";
import type { MessageKey } from "../../localization";
import { FromToastFileUseCase, ToastFileError } from "./from-toast-file.use-case";
import { ToToastFileUseCase } from "./to-toast-file.use-case";

const fromToastFile = new FromToastFileUseCase();
const toToastFile = new ToToastFileUseCase();

// input fans out: one row straight, one through hue noise; the layers node into the output
const fanOut = () => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "nz", type: "colorNoise", data: { deviationCoefficient: 0.5 } },
    {
      id: "cmp",
      type: "layers",
      data: {
        layers: [
          { id: "top", blendMode: "add" },
          { id: "bottom", blendMode: "normal" },
        ],
      },
    },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "in-nz", source: "in", target: "nz" },
    { id: "nz-cmp", source: "nz", target: "cmp", targetHandle: "top" },
    { id: "in-cmp", source: "in", target: "cmp", targetHandle: "bottom" },
    { id: "cmp-out", source: "cmp", target: "out" },
  ] as GraphEdge[],
});

const IMAGE_ID = "3f6c1a52-8e0b-4c1d-9a7e-2b5f4d6e8a90";

describe("fromToastFile", () => {
  test("export → import round trip keeps the graph, the current picture stays in the input", () => {
    const { nodes, edges } = FlowMapper.toFlow(toast2signac);
    const image = { nodes: nodes.map((node) => (node.type === "input" ? { ...node, data: { imageId: IMAGE_ID } } : node)), edges };
    const imported = fromToastFile.execute(
      toToastFile.execute(image.nodes, image.edges),
      IMAGE_ID,
    );
    expect(FlowMapper.toGraph(imported.nodes, imported.edges)).toEqual(
      FlowMapper.toGraph(image.nodes, image.edges),
    );
    expect(
      imported.nodes.find((node) => node.type === "input")?.data,
    ).toEqual({ imageId: IMAGE_ID });
  });

  test("import rebuilds the layout by chain order", () => {
    const { nodes } = fromToastFile.execute(JSON.stringify(toast2signac), null);
    expect(nodes.map(({ position }) => position)).toEqual(
      FlowMapper.toFlow(toast2signac).nodes.map(({ position }) => position),
    );
  });

  const onlyInput = toast2signac.nodes.filter(({ type }) => type === "input");
  test.each([
    ["not json", "{", "toast.not_json"],
    ["another json", JSON.stringify({ hello: "world" }), "toast.not_toast"],
    [
      "a param out of range",
      JSON.stringify({
        ...toast2signac,
        nodes: toast2signac.nodes.map((node) =>
          node.type === "colorNoise"
            ? { ...node, data: { deviationCoefficient: 2 } }
            : node,
        ),
      }),
      "toast.not_toast",
    ],
    [
      "a newer version",
      JSON.stringify({ ...toast2signac, version: 2 }),
      "toast.not_toast",
    ],
    [
      "no output",
      JSON.stringify({ ...toast2signac, nodes: onlyInput, edges: [] }),
      "error.one_input_output",
    ],
    [
      "two inputs",
      JSON.stringify({
        ...toast2signac,
        nodes: [...toast2signac.nodes, { ...onlyInput[0], id: "in2" }],
      }),
      "error.one_input_output",
    ],
    [
      "a cycle",
      JSON.stringify({
        ...fanOut(),
        edges: [
          ...fanOut().edges.slice(1),
          { id: "cmp-nz", source: "cmp", target: "nz" },
        ],
      }),
      "error.graph_loop",
    ],
    [
      "duplicate ids",
      JSON.stringify({
        ...toast2signac,
        nodes: toast2signac.nodes.map((node) =>
          node.type === "selectColor" ? { ...node, id: "nz" } : node,
        ),
      }),
      "error.duplicate_node",
    ],
  ])("import rejects %s with a message for the ui", (_, text, message) => {
    expect(() => fromToastFile.execute(text, null)).toThrow(
      new ToastFileError(message as MessageKey),
    );
  });
});

// in → move → out; move.x into track t1 of the animation node; the export settings beside
const animated = () => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "m", type: "move", data: { x: 1, y: 2 } },
    {
      id: "a",
      type: "animation",
      data: {
        fps: 24,
        frames: 4,
        tracks: [
          { id: "t1", keys: [] },
          { id: "t2", keys: [] },
        ],
      },
    },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "1", source: "in", target: "m" },
    { id: "2", source: "m", target: "out" },
    {
      id: "3",
      source: "m",
      sourceHandle: "x",
      target: "a",
      targetHandle: "t1",
    },
  ] as GraphEdge[],
  export: {
    format: "mp4" as const,
    loop: { seconds: 2.5, wholeCycles: false },
  },
});

describe("param links through the toast file", () => {
  test("survive export → import, keys and the export settings too", () => {
    const graph = animated();
    const node = graph.nodes.find(({ type }) => type === "animation")!;
    if (node.type === "animation")
      node.data.tracks[0]!.keys = [{ frame: 9, value: 3 }];
    const flow = FlowMapper.toFlow(graph);
    const imported = fromToastFile.execute(
      toToastFile.execute(flow.nodes, flow.edges, flow.export),
      null,
    );
    expect(FlowMapper.toGraph(imported.nodes, imported.edges).edges).toEqual(graph.edges);
    expect(imported.nodes.find(({ id }) => id === "a")!.data).toEqual(
      node.data,
    );
    expect(imported.export).toEqual(graph.export);
  });
});
