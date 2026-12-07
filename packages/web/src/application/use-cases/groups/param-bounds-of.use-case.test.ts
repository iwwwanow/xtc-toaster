import { describe, expect, test } from "bun:test";
import type { FlowEdge, FlowGroup, FlowNode } from "../../entities";
import { ParamBoundsOfUseCase } from "./param-bounds-of.use-case";

const paramBoundsOf = new ParamBoundsOfUseCase();

const instance = {
  id: "inst",
  type: "group",
  position: { x: 0, y: 0 },
  data: { group: "def" },
} as FlowNode;

// the instance exposes blur.radius through its group input's row-1; row-2 is unwired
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
      { id: "go", type: "groupOutput", position: { x: 0, y: 0 }, data: {} },
    ] as FlowNode[],
    edges: [
      { id: "a", source: "gi", target: "bl" },
      { id: "b", source: "bl", target: "go" },
      {
        id: "c",
        source: "bl",
        sourceHandle: "radius",
        target: "gi",
        targetHandle: "row-1",
      },
    ] as FlowEdge[],
  },
] as FlowGroup[];

describe("paramBoundsOf", () => {
  test("a node's own param", () => {
    const move = {
      id: "m",
      type: "move",
      position: { x: 0, y: 0 },
      data: { x: 0, y: 0 },
    } as FlowNode;
    expect(paramBoundsOf.execute(groups, move, "x")).toEqual({
      min: -100,
      max: 100,
      initial: 10,
    });
    expect(paramBoundsOf.execute(groups, move, "ghost")).toBeNull();
    expect(paramBoundsOf.execute(groups, undefined, "x")).toBeNull();
  });

  test("an instance's exposed param — its inner node's bounds", () => {
    expect(paramBoundsOf.execute(groups, instance, "row-1")).toEqual({
      min: 0,
      max: 20,
      initial: 4,
    });
    // unwired, unknown, no group
    expect(paramBoundsOf.execute(groups, instance, "row-2")).toBeNull();
    expect(
      paramBoundsOf.execute(
        groups,
        { ...instance, data: { group: "ghost" } } as FlowNode,
        "row-1",
      ),
    ).toBeNull();
  });
});
