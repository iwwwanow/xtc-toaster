import { describe, expect, test } from "bun:test";
import type { FlowGroup, FlowNode } from "../../../application";
import { delayRowLabel, paramLabel, paramRowLabel } from "./labels.hook";

const moveNode = {
  id: "m",
  type: "move",
  position: { x: 0, y: 0 },
  data: { x: 7, y: 0 },
} as FlowNode;

describe("a group's instance", () => {
  const instance = {
    id: "g",
    type: "group",
    position: { x: 0, y: 0 },
    data: { group: "def" },
  } as unknown as FlowNode;
  // a group input's row wired to the inner node's param — the instance exposes it as `blur.radius`
  const groups = [
    {
      id: "def",
      name: "group 1",
      nodes: [
        {
          id: "gi",
          type: "groupInput",
          position: { x: 0, y: 0 },
          data: { rows: [{ id: "row-1" }, { id: "row-2" }] },
        },
        {
          id: "bl",
          type: "blur",
          position: { x: 0, y: 0 },
          data: { radius: 4 },
        },
      ],
      edges: [
        {
          id: "e",
          source: "bl",
          sourceHandle: "radius",
          target: "gi",
          targetHandle: "row-2",
        },
      ],
    },
  ] as unknown as FlowGroup[];

  test("its param reads as the group's name and what it exposes", () => {
    expect(
      paramLabel({ node: instance, param: "row-2", shift: 0 }, groups),
    ).toBe("group 1.blur.radius");
  });

  test("a group's row drops the node and keeps the shift", () => {
    expect(
      paramRowLabel({ node: instance, param: "row-2", shift: 0 }, groups),
    ).toBe("blur.radius");
    expect(paramRowLabel({ node: moveNode, param: "x", shift: 3 })).toBe("x +3");
  });
});

describe("tracks behind a delay", () => {
  const nodes = [
    { id: "m", type: "move", position: { x: 0, y: 0 }, data: { x: 0, y: 0 } },
    {
      id: "d",
      type: "delay",
      position: { x: 0, y: 0 },
      data: { frames: 3, rows: [{ id: "r1" }, { id: "r2" }] },
    },
    {
      id: "d2",
      type: "delay",
      position: { x: 0, y: 0 },
      data: { frames: -1, rows: [{ id: "r1" }] },
    },
  ] as unknown as FlowNode[];
  const edges = [
    {
      id: "3",
      source: "m",
      sourceHandle: "y",
      target: "d",
      targetHandle: "r2",
    },
    {
      id: "4",
      source: "d",
      sourceHandle: "r2",
      target: "d2",
      targetHandle: "r1",
    },
  ];

  test("a row shows the param wired into it, a free one — a hint", () => {
    expect(delayRowLabel(nodes, edges, "d2", "r1")).toBe("move.y +3");
    expect(delayRowLabel(nodes, [], "d", "r1")).toBe("wire a param here");
  });
});
