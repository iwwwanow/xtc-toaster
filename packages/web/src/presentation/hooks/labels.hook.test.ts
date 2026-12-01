import { describe, expect, test } from "bun:test";
import type { FlowGroup, FlowNode } from "../../application";
import { delayRowLabel, paramLabel, trackLabel } from "./labels.hook";

const moveNode = {
  id: "m",
  type: "move",
  position: { x: 0, y: 0 },
  data: { x: 7, y: 0 },
} as FlowNode;

describe("trackLabel", () => {
  test("the name: the param from the link, no link or a removed source — from the id", () => {
    const link = {
      id: "e",
      source: "m",
      sourceHandle: "x",
      target: "a",
      targetHandle: "track-3",
    };
    expect(trackLabel([moveNode], [link], "a", "track-3")).toBe("move.x");
    expect(trackLabel([moveNode], [], "a", "track-3")).toBe("track 3");
    expect(trackLabel([], [link], "a", "track-3")).toBe("track 3");
  });
});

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
      id: "1",
      source: "m",
      sourceHandle: "x",
      target: "d",
      targetHandle: "r1",
    },
    {
      id: "2",
      source: "d",
      sourceHandle: "r1",
      target: "a",
      targetHandle: "track-1",
    },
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

  test("a track's name goes through the delays", () => {
    expect(trackLabel(nodes, edges, "a", "track-1")).toBe("move.x +3");
  });

  test("a row shows the param wired into it, a free one — a hint", () => {
    expect(delayRowLabel(nodes, edges, "d2", "r1")).toBe("move.y +3");
    expect(delayRowLabel(nodes, [], "d", "r1")).toBe("wire a param here");
  });
});
