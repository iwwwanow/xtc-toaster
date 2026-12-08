import { describe, expect, test } from "bun:test";
import type { FlowEdge, FlowGroup, FlowNode } from "../../entities";
import { validateGraph } from "@xtc-toaster/contract";
import { FlowMapper } from "../../mappers/flow.mapper";
import { WithoutUnexposedUseCase } from "./without-unexposed.use-case";

const withoutUnexposed = new WithoutUnexposedUseCase();

// group 1 exposes blur.radius (row-1); group 2 exposes it through an inner instance; the root wires it into a value
const nested = () => {
  const groups: FlowGroup[] = [
    {
      id: "g1",
      name: "group 1",
      nodes: [
        {
          id: "gi1",
          type: "groupInput",
          position: { x: 0, y: 0 },
          data: { rows: [{ id: "row-1" }] },
        },
        { id: "bl", type: "blur", position: { x: 0, y: 0 }, data: { radius: 4 } },
        { id: "go1", type: "groupOutput", position: { x: 0, y: 0 }, data: {} },
      ] as FlowNode[],
      edges: [
        { id: "a", source: "gi1", target: "bl" },
        { id: "b", source: "bl", target: "go1" },
        {
          id: "c",
          source: "bl",
          sourceHandle: "radius",
          target: "gi1",
          targetHandle: "row-1",
        },
      ] as FlowEdge[],
    },
    {
      id: "g2",
      name: "group 2",
      nodes: [
        {
          id: "gi2",
          type: "groupInput",
          position: { x: 0, y: 0 },
          data: { rows: [{ id: "row-1" }] },
        },
        {
          id: "inner",
          type: "group",
          position: { x: 0, y: 0 },
          data: { group: "g1" },
        },
        { id: "go2", type: "groupOutput", position: { x: 0, y: 0 }, data: {} },
      ] as FlowNode[],
      edges: [
        { id: "d", source: "gi2", target: "inner" },
        { id: "e", source: "inner", target: "go2" },
        {
          id: "f",
          source: "inner",
          sourceHandle: "row-1",
          target: "gi2",
          targetHandle: "row-1",
        },
      ] as FlowEdge[],
    },
  ];
  return {
    nodes: [
      {
        id: "in",
        type: "input",
        position: { x: 0, y: 0 },
        data: { imageId: null },
      },
      {
        id: "outer",
        type: "group",
        position: { x: 0, y: 0 },
        data: { group: "g2", params: { "row-1": 7 } },
      },
      { id: "out", type: "output", position: { x: 0, y: 0 }, data: {} },
      { id: "v", type: "value", position: { x: 0, y: 0 }, data: { value: 1 } },
    ] as FlowNode[],
    edges: [
      { id: "1", source: "in", target: "outer" },
      { id: "2", source: "outer", target: "out" },
      { id: "3", source: "outer", sourceHandle: "row-1", target: "v" },
    ] as FlowEdge[],
    groups,
  };
};

describe("withoutUnexposed", () => {
  test("a row unwired deep inside goes up: the outer group's row and the root's links out of it", () => {
    const result = nested();
    // group 2 stops exposing blur.radius: its row ends nowhere, the root's value loses its link
    const groups = result.groups.map((group) =>
      group.id === "g2"
        ? {
            ...group,
            edges: group.edges.filter(
              ({ targetHandle }) => targetHandle !== "row-1",
            ),
          }
        : group,
    );
    const pruned = withoutUnexposed.execute({ ...result, groups });
    expect(pruned.edges.some(({ target }) => target === "v")).toBe(false);
    expect(pruned.nodes.find(({ id }) => id === "outer")?.data).toEqual({
      group: "g2",
      params: {},
    });
    expect(
      validateGraph(
        FlowMapper.toGraph(pruned.nodes, pruned.edges, undefined, pruned.groups),
      ),
    ).toBeNull();
  });

  test("a row unwired inside: the instances lose their own value and their links out of it", () => {
    const result = nested();
    const groups = result.groups.map((group) =>
      group.id === "g1"
        ? {
            ...group,
            edges: group.edges.filter(
              ({ targetHandle }) => targetHandle !== "row-1",
            ),
          }
        : group,
    );
    const pruned = withoutUnexposed.execute({ ...result, groups });
    // group 1 exposes nothing → group 2's row for it unwires too → the root's link goes
    expect(pruned.groups[1]!.edges.some(({ sourceHandle }) => sourceHandle)).toBe(
      false,
    );
    expect(pruned.edges.some(({ target }) => target === "v")).toBe(false);
    expect(pruned.nodes.find(({ id }) => id === "outer")?.data).toEqual({
      group: "g2",
      params: {},
    });
    expect(
      validateGraph(
        FlowMapper.toGraph(pruned.nodes, pruned.edges, undefined, pruned.groups),
      ),
    ).toBeNull();
    // nothing to take — the same arrays back
    const same = withoutUnexposed.execute(result);
    expect(same.nodes).toBe(result.nodes);
    expect(same.edges).toBe(result.edges);
    expect(same.groups).toBe(result.groups);
  });
});
