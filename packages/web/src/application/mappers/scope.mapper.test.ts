import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode, ToastGraph } from "@xtc-toaster/contract";
import { FlowMapper } from "./flow.mapper";
import { ScopeMapper } from "./scope.mapper";

// in → instance → out; the group's inside: group input → blur → group output
const grouped = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "inst", type: "group", data: { group: "g" } },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "1", source: "in", target: "inst" },
    { id: "2", source: "inst", target: "out" },
  ] as GraphEdge[],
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

const opened = () => FlowMapper.toFlow(grouped());

describe("ScopeMapper.root", () => {
  test("a toast with no groups: the level is all of it", () => {
    const { nodes, edges } = opened();
    const level = FlowMapper.toLevel(nodes, edges);
    expect(ScopeMapper.root(level)).toEqual({
      version: TOAST_GRAPH_VERSION,
      ...level,
    });
  });
});

describe("ScopeMapper.of", () => {
  test("at the root: the level plus every group definition", () => {
    const flow = opened();
    const level = FlowMapper.toLevel(flow.nodes, flow.edges);
    const graph = ScopeMapper.of(flow, null)(level);
    expect(graph.nodes.map(({ id }) => id)).toEqual(["in", "inst", "out"]);
    expect(graph.groups!.map(({ id }) => id)).toEqual(["g"]);
    expect(graph.groups![0]!.nodes.map(({ id }) => id)).toEqual([
      "gi",
      "bl",
      "go",
    ]);
  });

  test("inside a group: the root and the other definitions around the level", () => {
    const flow = opened();
    const group = flow.groups![0]!;
    const level = FlowMapper.toLevel(group.nodes, group.edges);
    const graph = ScopeMapper.of(flow, group.id)(level);
    expect(graph.nodes.map(({ id }) => id)).toEqual(["in", "inst", "out"]);
    expect(graph.groups).toHaveLength(1);
    expect(graph.groups![0]).toMatchObject({ id: "g", name: "group 1" });
    expect(graph.groups![0]!.edges).toEqual(level.edges);
  });

  test("a group that isn't there: the root scope", () => {
    const flow = opened();
    const level = FlowMapper.toLevel(flow.nodes, flow.edges);
    const graph = ScopeMapper.of(flow, "missing")(level);
    expect(graph.nodes.map(({ id }) => id)).toEqual(["in", "inst", "out"]);
    expect(graph.groups!.map(({ id }) => id)).toEqual(["g"]);
  });
});
