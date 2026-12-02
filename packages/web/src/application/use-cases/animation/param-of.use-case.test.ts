import { describe, expect, test } from "bun:test";
import type { FlowNode } from "../../entities";
import { ParamOfUseCase } from "./param-of.use-case";

const paramOf = new ParamOfUseCase();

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

describe("paramOf", () => {
  test("the param behind the delays, their shift summed", () => {
    expect(paramOf.execute(nodes, edges, "d", "r1")).toMatchObject({
      node: { id: "m" },
      param: "x",
      shift: 3,
    });
    expect(paramOf.execute(nodes, edges, "d2", "r1")).toMatchObject({
      node: { id: "m" },
      param: "y",
      shift: 2,
    });
  });

  test("a row nothing is wired into, a source that is gone — none", () => {
    expect(paramOf.execute(nodes, [], "d", "r1")).toBeNull();
    expect(paramOf.execute(nodes, edges, "gone", "x")).toBeNull();
  });

  test("a param straight out of its node is its own, no shift", () => {
    expect(paramOf.execute(nodes, edges, "m", "x")).toMatchObject({
      node: { id: "m" },
      param: "x",
      shift: 0,
    });
  });
});
