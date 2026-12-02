import { describe, expect, test } from "bun:test";
import type { FlowEdge, FlowGroup, FlowNode } from "../../entities";
import { OwnParamValueUseCase } from "./own-param-value.use-case";

const ownParamValue = new OwnParamValueUseCase();

const instance = {
  id: "inst",
  type: "group",
  position: { x: 0, y: 0 },
  data: { group: "def", params: { "row-1": 12 } },
} as FlowNode;

// the instance exposes blur.radius (value 4) through its group input's row-1
const groups = [
  {
    id: "def",
    name: "group 1",
    nodes: [
      {
        id: "gi",
        type: "groupInput",
        position: { x: 0, y: 0 },
        data: { rows: [{ id: "row-1" }] },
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

describe("ownParamValue", () => {
  test("a node's own data; not a number — null", () => {
    const move = {
      id: "m",
      type: "move",
      position: { x: 0, y: 0 },
      data: { x: 7, y: 0 },
    } as FlowNode;
    expect(ownParamValue.execute(groups, move, "x")).toBe(7);
    expect(ownParamValue.execute(groups, move, "ghost")).toBeNull();
    expect(ownParamValue.execute(groups, undefined, "x")).toBeNull();
    const matrix = {
      id: "mx",
      type: "matrix",
      position: { x: 0, y: 0 },
      data: { matrix: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
    } as unknown as FlowNode;
    expect(ownParamValue.execute(groups, matrix, "matrix")).toBeNull();
  });

  test("an instance's own value, else the inner node's", () => {
    expect(ownParamValue.execute(groups, instance, "row-1")).toBe(12);
    expect(
      ownParamValue.execute(
        groups,
        { ...instance, data: { group: "def" } } as FlowNode,
        "row-1",
      ),
    ).toBe(4);
    // nothing exposed under that row, no group
    expect(ownParamValue.execute(groups, instance, "row-2")).toBeNull();
    expect(
      ownParamValue.execute(
        groups,
        { ...instance, data: { group: "ghost" } } as FlowNode,
        "row-1",
      ),
    ).toBeNull();
  });
});
