import { describe, expect, test } from "bun:test";
import { INITIAL_DATA, TOAST_GRAPH_VERSION, validateGraph } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode } from "@xtc-toaster/contract";
import type { FlowEdge } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import { LeaveCopiesBehindUseCase } from "./leave-copies-behind.use-case";

const ids = () => {
  let n = 0;
  return { generate: () => `c${++n}` };
};
const leaveCopiesBehind = (id = ids()) => new LeaveCopiesBehindUseCase(id);

// in → nz → cmp:top, in → cmp:bottom, cmp → out; nz's param animated
const flow = () => {
  const graph = {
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
  };
  graph.nodes.push({
    id: "an",
    type: "animation",
    data: { ...INITIAL_DATA.animation, tracks: [{ id: "t", keys: [] }] },
  } as GraphNode);
  graph.edges.push({
    id: "nz-an",
    source: "nz",
    sourceHandle: "deviationCoefficient",
    target: "an",
    targetHandle: "t",
  });
  return FlowMapper.toFlow(graph);
};
const links = (edges: FlowEdge[]) =>
  edges
    .map(
      ({ source, sourceHandle, target, targetHandle }) =>
        `${source}${sourceHandle ? `.${sourceHandle}` : ""}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
    )
    .sort();
const valid = (nodes: Parameters<LeaveCopiesBehindUseCase["execute"]>[0], edges: FlowEdge[]) =>
  expect(validateGraph(FlowMapper.toGraph(nodes, edges))).toBeNull();

describe("leaveCopiesBehind", () => {
  test("one node: the copy left behind takes every link, the dragged one goes bare", () => {
    const { nodes, edges } = flow();
    const result = leaveCopiesBehind().execute(nodes, edges, ["nz"])!;
    expect(result.nodes.map(({ id }) => id)).toEqual([
      ...nodes.map(({ id }) => id),
      "c1",
    ]);
    const copy = result.nodes.find(({ id }) => id === "c1")!;
    const nz = nodes.find(({ id }) => id === "nz")!;
    expect(copy).toMatchObject({
      type: "colorNoise",
      data: nz.data,
      position: nz.position,
    });
    expect(links(result.edges)).toEqual([
      "c1.deviationCoefficient>an:t",
      "c1>cmp:top",
      "cmp>out",
      "in>c1",
      "in>cmp:bottom",
    ]);
    valid(result.nodes, result.edges);
  });

  test("several: links between them are kept and cloned between the copies, links out go to the copies", () => {
    const { nodes, edges } = flow();
    const result = leaveCopiesBehind().execute(nodes, edges, ["nz", "cmp"])!;
    expect(links(result.edges)).toEqual([
      "c1.deviationCoefficient>an:t",
      "c1>c2:top",
      "c2>out",
      "in>c1",
      "in>c2:bottom",
      "nz>cmp:top",
    ]);
    valid(result.nodes, result.edges);
  });

  test("the copy's data is its own", () => {
    const { nodes, edges } = flow();
    const result = leaveCopiesBehind().execute(nodes, edges, ["cmp"])!;
    const copy = result.nodes.find(({ id }) => id === "c1")!;
    expect(copy.data).not.toBe(nodes.find(({ id }) => id === "cmp")!.data);
  });

  test("input, output and animation are never copied — dragged alone, nothing", () => {
    const { nodes, edges } = flow();
    expect(
      leaveCopiesBehind().execute(nodes, edges, ["in", "out", "an"]),
    ).toBeNull();
    const result = leaveCopiesBehind().execute(nodes, edges, ["in", "nz"])!;
    expect(result.nodes).toHaveLength(nodes.length + 1);
    // the input only moves: its link to the dragged node is a link out of the copies, it goes to the one left
    expect(links(result.edges)).toContain("in>c1");
    valid(result.nodes, result.edges);
  });
});
