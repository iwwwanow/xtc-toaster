import { describe, expect, test } from "bun:test";
import { INITIAL_DATA, TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode } from "@xtc-toaster/contract";
import { FlowMapper } from "../../mappers/flow.mapper";
import { LinkOntoNodeUseCase } from "./link-onto-node.use-case";
import { WithLinkUseCase } from "./with-link.use-case";

const linkOntoNode = new LinkOntoNodeUseCase();
const withLink = new WithLinkUseCase();

// in → nz → cmp:top, in → cmp:bottom, cmp → out; a free blur, a layers node with a free row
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
  graph.nodes.push(
    { id: "bl", type: "blur", data: { radius: 4 } } as GraphNode,
    {
      id: "ly",
      type: "layers",
      data: {
        layers: [
          { id: "a", blendMode: "normal" },
          { id: "b", blendMode: "add" },
        ],
      },
    } as GraphNode,
    {
      id: "an",
      type: "animation",
      data: { ...INITIAL_DATA.animation, tracks: [] },
    } as GraphNode,
    {
      id: "dl",
      type: "delay",
      data: structuredClone(INITIAL_DATA.delay),
    } as unknown as GraphNode,
  );
  graph.edges.push({
    id: "bl-ly",
    source: "bl",
    target: "ly",
    targetHandle: "a",
  });
  return FlowMapper.toFlow(graph);
};

describe("linkOntoNode", () => {
  test("a node's frame is its input", () => {
    const { nodes, edges } = flow();
    expect(linkOntoNode.execute(nodes, edges, "in", "bl", null)).toEqual({
      source: "in",
      target: "bl",
    });
  });

  test("a taken input is replaced, like a drop on its handle", () => {
    const { nodes, edges } = flow();
    const link = linkOntoNode.execute(nodes, edges, "bl", "out", null);
    expect(link).toEqual({ source: "bl", target: "out" });
    const next = withLink.execute(edges, link!);
    expect(
      next.filter(({ target }) => target === "out").map(({ source }) => source),
    ).toEqual(["bl"]);
  });

  test("layers: the row under the pointer, taken or not", () => {
    const { nodes, edges } = flow();
    expect(linkOntoNode.execute(nodes, edges, "nz", "ly", "a")).toEqual({
      source: "nz",
      target: "ly",
      targetHandle: "a",
    });
    expect(linkOntoNode.execute(nodes, edges, "nz", "ly", "b")).toEqual({
      source: "nz",
      target: "ly",
      targetHandle: "b",
    });
    expect(linkOntoNode.execute(nodes, edges, "nz", "ly", "missing")).toBeNull();
  });

  test("layers: over the frame, no row — the top free row; all taken — nothing", () => {
    const { nodes, edges } = flow();
    expect(linkOntoNode.execute(nodes, edges, "nz", "ly", null)).toEqual({
      source: "nz",
      target: "ly",
      targetHandle: "b",
    });
    expect(linkOntoNode.execute(nodes, edges, "bl", "cmp", null)).toBeNull();
  });

  test("the link being moved doesn't take its row", () => {
    const { nodes, edges } = flow();
    expect(
      linkOntoNode.execute(nodes, edges, "nz", "cmp", null, "nz-cmp"),
    ).toEqual({
      source: "nz",
      target: "cmp",
      targetHandle: "top",
    });
    const next = withLink.execute(
      edges,
      { source: "nz", target: "ly", targetHandle: "b" },
      "nz-cmp",
    );
    expect(next.some(({ id }) => id === "nz-cmp")).toBe(false);
    expect(
      next
        .filter(({ target }) => target === "cmp")
        .map(({ targetHandle }) => targetHandle),
    ).toEqual(["bottom"]);
  });

  test("no pixel input, the wire's own node, a cycle — nothing", () => {
    const { nodes, edges } = flow();
    for (const id of ["in", "an", "dl", "missing"])
      expect(linkOntoNode.execute(nodes, edges, "nz", id, null)).toBeNull();
    expect(linkOntoNode.execute(nodes, edges, "bl", "bl", null)).toBeNull();
    expect(linkOntoNode.execute(nodes, edges, "cmp", "nz", null)).toBeNull();
  });
});
