import { describe, expect, test } from "bun:test";
import { INITIAL_DATA, TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode } from "@xtc-toaster/contract";
import type { FlowEdge } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import { KeepChainUseCase } from "./keep-chain.use-case";

const keepChain = new KeepChainUseCase();

// what xyflow does on delete: the nodes and every edge touching them go, keepChain runs on the rest
const remove = (
  flow: { nodes: Parameters<KeepChainUseCase["execute"]>[0]; edges: FlowEdge[] },
  ids: string[],
) => {
  const removed = {
    nodes: ids,
    edges: flow.edges.filter(
      ({ source, target }) => ids.includes(source) || ids.includes(target),
    ),
  };
  const nodes = flow.nodes.filter(({ id }) => !ids.includes(id));
  const edges = flow.edges.filter((edge) => !removed.edges.includes(edge));
  return links(keepChain.execute(nodes, edges, removed));
};
const links = (edges: FlowEdge[]) =>
  edges
    .map(
      ({ source, target, targetHandle }) =>
        `${source}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
    )
    .sort();
const chain = (...extra: GraphEdge[]) =>
  FlowMapper.toFlow({
    version: TOAST_GRAPH_VERSION,
    nodes: [
      { id: "in", type: "input", data: { imageId: null } },
      { id: "bl", type: "blur", data: { radius: 4 } },
      { id: "op", type: "opacity", data: { opacity: 0.5 } },
      { id: "out", type: "output", data: {} },
      {
        id: "an",
        type: "animation",
        data: { ...INITIAL_DATA.animation, tracks: [{ id: "t", keys: [] }] },
      },
    ] as GraphNode[],
    edges: [
      { id: "in-bl", source: "in", target: "bl" },
      { id: "bl-op", source: "bl", target: "op" },
      { id: "op-out", source: "op", target: "out" },
      ...extra,
    ],
  });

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

describe("keepChain", () => {
  test("A → node → B becomes A → B", () => {
    expect(remove(chain(), ["bl"])).toEqual(["in>op", "op>out"]);
  });

  test("deleted together: A → n1 → n2 → B — A → B", () => {
    expect(remove(chain(), ["bl", "op"])).toEqual(["in>out"]);
  });

  test("a fan-out: A into each, a layers row keeps its row", () => {
    const { nodes, edges } = FlowMapper.toFlow(fanOut());
    // in → nz → cmp:top — nz deleted, in goes into the top row too
    expect(remove({ nodes, edges }, ["nz"])).toEqual([
      "cmp>out",
      "in>cmp:bottom",
      "in>cmp:top",
    ]);
    // bl feeds op and a layers row — in goes into both
    const fork = chain({
      id: "bl-ly",
      source: "bl",
      target: "ly",
      targetHandle: "a",
    });
    const ly = {
      id: "ly",
      type: "layers",
      position: { x: 0, y: 0 },
      data: { layers: [{ id: "a", blendMode: "normal" }] },
    };
    expect(
      remove(
        {
          nodes: [...fork.nodes, ly as (typeof fork.nodes)[number]],
          edges: fork.edges,
        },
        ["bl"],
      ),
    ).toEqual(["in>ly:a", "in>op", "op>out"]);
  });

  test("layers with several rows linked leaves nothing; with one — keeps it", () => {
    const { nodes, edges } = FlowMapper.toFlow(fanOut());
    expect(remove({ nodes, edges }, ["cmp"])).toEqual(["in>nz"]);
    const one = edges.filter(({ id }) => id !== "in-cmp");
    expect(remove({ nodes, edges: one }, ["cmp"])).toEqual(["in>nz", "nz>out"]);
  });

  test("param links go with the node; an unlinked side leaves nothing", () => {
    const animated = chain({
      id: "p",
      source: "bl",
      sourceHandle: "radius",
      target: "an",
      targetHandle: "t",
    });
    expect(remove(animated, ["bl"])).toEqual(["in>op", "op>out"]);
    const open = chain();
    expect(
      remove(
        { ...open, edges: open.edges.filter(({ id }) => id !== "in-bl") },
        ["bl"],
      ),
    ).toEqual(["op>out"]);
  });
});
