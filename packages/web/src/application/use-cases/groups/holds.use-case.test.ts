import { describe, expect, test } from "bun:test";
import type { FlowGroup, FlowNode } from "../../entities";
import { HoldsUseCase } from "./holds.use-case";

const holds = new HoldsUseCase();

const definition = (id: string, ...instances: string[]): FlowGroup =>
  ({
    id,
    name: id,
    nodes: instances.map((group) => ({
      id: `${id}-${group}`,
      type: "group",
      position: { x: 0, y: 0 },
      data: { group },
    })) as FlowNode[],
    edges: [],
  }) as FlowGroup;

// outer → inner → deepest; second is a group of its own
const groups = [
  definition("outer", "inner"),
  definition("inner", "deepest"),
  definition("deepest"),
  definition("second"),
];

describe("holds", () => {
  test("a group, the groups inside it, at any depth", () => {
    expect(holds.execute(groups, "outer", "inner")).toBe(true);
    expect(holds.execute(groups, "outer", "deepest")).toBe(true);
    expect(holds.execute(groups, "inner", "outer")).toBe(false);
    expect(holds.execute(groups, "outer", "second")).toBe(false);
    // itself, any depth — an instance of it inside it would be a group holding itself
    expect(holds.execute(groups, "inner", "inner")).toBe(true);
    expect(holds.execute(groups, "second", "second")).toBe(true);
  });

  test("a loop of definitions doesn't hang the walk", () => {
    const loop = [definition("a", "b"), definition("b", "a")];
    expect(holds.execute(loop, "a", "b")).toBe(true);
    expect(holds.execute(loop, "a", "c")).toBe(false);
  });
});
