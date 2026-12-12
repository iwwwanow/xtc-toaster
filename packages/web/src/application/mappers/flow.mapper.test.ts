import { describe, expect, test } from "bun:test";
import { toast2signac } from "@xtc-toaster/toasts";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode, ToastGraph } from "@xtc-toaster/contract";
import { isFixed } from "../entities";
import { FlowMapper } from "./flow.mapper";

// input fans out: one row straight, one through hue noise; the layers node into the output
const fanOut = (): ToastGraph => ({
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

const animated = (): ToastGraph => ({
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
});

// in → instance → out; the group's inside: group input → blur → group output
const grouped = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "inst", type: "group", data: { group: "g" } },
    { id: "out", type: "output", data: {} },
  ],
  edges: [
    { id: "1", source: "in", target: "inst" },
    { id: "2", source: "inst", target: "out" },
  ],
  groups: [
    {
      id: "g",
      name: "group 1",
      nodes: [
        { id: "gi", type: "groupInput", data: { rows: [] } },
        { id: "bl", type: "blur", data: { radius: 4 } },
        { id: "go", type: "groupOutput", data: {} },
      ],
      edges: [
        { id: "gi-bl", source: "gi", target: "bl" },
        { id: "bl-go", source: "bl", target: "go" },
      ],
    },
  ],
});

describe("FlowMapper.toFlow", () => {
  test("carries targetHandle, a plain edge stays without it", () => {
    const { edges } = FlowMapper.toFlow(fanOut());
    expect(edges.find(({ id }) => id === "nz-cmp")).toMatchObject({
      targetHandle: "top",
    });
    expect(edges.find(({ id }) => id === "in-nz")).not.toHaveProperty(
      "targetHandle",
    );
  });

  test("carries a group definition's inside as flow nodes", () => {
    const flow = FlowMapper.toFlow(grouped());
    expect(flow.groups).toHaveLength(1);
    expect(flow.groups![0]!.name).toBe("group 1");
    expect(flow.groups![0]!.nodes.map(({ id }) => id)).toEqual([
      "gi",
      "bl",
      "go",
    ]);
    expect(flow.groups![0]!.nodes[0]!.position).toBeDefined();
  });

  test("input and output are fixed — no deletion, no copying (isFixed)", () => {
    expect(
      FlowMapper.toFlow(toast2signac)
        .nodes.filter(({ type }) => isFixed(type))
        .map(({ id }) => id),
    ).toEqual(["in", "out"]);
  });
});

describe("FlowMapper.toGraph", () => {
  test("round-trips a toast", () => {
    const { nodes, edges } = FlowMapper.toFlow(toast2signac);
    expect(FlowMapper.toGraph(nodes, edges)).toEqual(toast2signac);
  });

  test("strips ui fields", () => {
    const { nodes, edges } = FlowMapper.toFlow(toast2signac);
    const withUi = nodes.map((node) => ({
      ...node,
      selected: true,
      measured: { width: 150, height: 40 },
    }));
    const graph = FlowMapper.toGraph(
      withUi,
      edges.map((edge) => ({ ...edge, animated: true })),
    );
    expect(graph.nodes[0]).toEqual({
      id: "in",
      type: "input",
      data: { imageId: null },
    });
    expect(graph.edges[0]).toEqual({ id: "in-nz", source: "in", target: "nz" });
  });

  test("no export settings — no field", () => {
    const { nodes, edges } = FlowMapper.toFlow(toast2signac);
    expect(FlowMapper.toGraph(nodes, edges, {})).not.toHaveProperty("export");
  });

  test("round-trips a layers node graph", () => {
    const { nodes, edges } = FlowMapper.toFlow(fanOut());
    expect<unknown>(FlowMapper.toGraph(nodes, edges)).toEqual(fanOut());
  });

  test("xyflow's null handles don't reach the contract", () => {
    const { nodes, edges } = FlowMapper.toFlow(fanOut());
    const fromXyflow = edges.map((edge) => ({
      sourceHandle: null,
      targetHandle: null,
      ...edge,
    }));
    expect(FlowMapper.toGraph(nodes, fromXyflow).edges[0]).toEqual({
      id: "in-nz",
      source: "in",
      target: "nz",
    });
  });

  test("param links survive toFlow → toGraph", () => {
    const { nodes, edges } = FlowMapper.toFlow(animated());
    expect(FlowMapper.toGraph(nodes, edges).edges).toEqual(animated().edges);
  });
});

describe("FlowMapper.toLevel", () => {
  test("drops xyflow's null handles", () => {
    const { nodes, edges } = FlowMapper.toFlow(fanOut());
    const level = FlowMapper.toLevel(
      nodes,
      edges.map((edge) => ({ ...edge, sourceHandle: null, targetHandle: null })),
    );
    expect(level.edges[0]).toEqual({ id: "in-nz", source: "in", target: "nz" });
  });
});
