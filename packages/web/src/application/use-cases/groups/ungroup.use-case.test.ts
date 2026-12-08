import { describe, expect, test } from "bun:test";
import type { FlowEdge, FlowGroup, FlowNode } from "../../entities";
import { validateGraph } from "@xtc-toaster/contract";
import { FlowMapper } from "../../mappers/flow.mapper";
import { UngroupUseCase } from "./ungroup.use-case";

const ids = (prefix = "n") => {
  let n = 0;
  return { generate: () => `${prefix}${++n}` };
};
const ungroup = (id = ids()) => new UngroupUseCase(id);
const links = (edges: readonly FlowEdge[]) =>
  edges
    .map(
      ({ source, sourceHandle, target, targetHandle }) =>
        `${source}${sourceHandle ? `.${sourceHandle}` : ""}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
    )
    .sort();

// the root: in → instance → out, the instance's exposed row driving a value; inside: group input → move → group output
const root = () => ({
  nodes: [
    { id: "in", type: "input", position: { x: 0, y: 0 }, data: { imageId: null } },
    {
      id: "inst",
      type: "group",
      position: { x: 1000, y: 2000 },
      data: { group: "g", params: { "row-1": 9 } },
    },
    { id: "out", type: "output", position: { x: 2000, y: 0 }, data: {} },
    { id: "v", type: "value", position: { x: 2000, y: 500 }, data: { value: 1 } },
  ] as FlowNode[],
  edges: [
    { id: "1", source: "in", target: "inst" },
    { id: "2", source: "inst", target: "out" },
    { id: "3", source: "inst", sourceHandle: "row-1", target: "v" },
  ] as FlowEdge[],
  groups: [
    {
      id: "g",
      name: "group 1",
      nodes: [
        {
          id: "gi",
          type: "groupInput",
          position: { x: -400, y: 0 },
          data: { rows: [{ id: "row-1" }] },
        },
        {
          id: "m",
          type: "move",
          position: { x: 10, y: 20 },
          data: { x: 1, y: 2 },
        },
        {
          id: "s",
          type: "scale",
          position: { x: 60, y: 20 },
          data: { x: 1, y: 1 },
        },
        {
          id: "go",
          type: "groupOutput",
          position: { x: 400, y: 0 },
          data: {},
        },
      ] as FlowNode[],
      edges: [
        { id: "gi-m", source: "gi", target: "m" },
        { id: "m-s", source: "m", target: "s" },
        { id: "s-go", source: "s", target: "go" },
        {
          id: "m-gi",
          source: "m",
          sourceHandle: "x",
          target: "gi",
          targetHandle: "row-1",
        },
      ] as FlowEdge[],
    },
  ] as FlowGroup[],
});

describe("ungroup", () => {
  test("an instance back into its nodes under new ids, its own values in, wired where it stood", () => {
    const result = ungroup().execute(root(), "inst", null)!;
    const move = result.nodes.find(({ id }) => id === "n1")!;
    expect(move.data).toEqual({ x: 9, y: 2 });
    expect(result.nodes.find(({ id }) => id === "n2")?.data).toEqual({
      x: 1,
      y: 1,
    });
    expect(links(result.edges)).toEqual([
      "in>n1",
      "n1.x>v",
      "n1>n2",
      "n2>out",
    ]);
    expect(
      result.nodes
        .filter(({ id }) => result.restored.includes(id))
        .map(({ id }) => id)
        .sort(),
    ).toEqual(["n1", "n2"]);
    expect(result.restored).toHaveLength(2);
    // the group stays — other instances, the menu
    expect(result.groups).toHaveLength(1);
    expect(validateGraph(FlowMapper.toGraph(result.nodes, result.edges, undefined, result.groups))).toBeNull();
  });

  test("the inside keeps its layout, its corner where the instance stood", () => {
    const result = ungroup().execute(root(), "inst", null)!;
    const position = (nodeId: string) =>
      result.nodes.find(({ id }) => id === nodeId)?.position;
    expect(position("n1")).toEqual({ x: 1000, y: 2000 });
    expect(position("n2")).toEqual({ x: 1050, y: 2000 });
  });

  test("not an instance — null", () => {
    expect(ungroup().execute(root(), "v")).toBeNull();
  });
});
