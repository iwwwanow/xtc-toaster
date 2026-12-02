import { describe, expect, test } from "bun:test";
import type { FlowNode } from "../../entities";
import { ParamValueUseCase } from "./param-value.use-case";

const paramValue = new ParamValueUseCase();
const moveNode = {
  id: "m",
  type: "move",
  position: { x: 0, y: 0 },
  data: { x: 7, y: 0 },
} as FlowNode;

describe("paramValue", () => {
  test("the value a param has in the node's own data", () => {
    expect(paramValue.execute([moveNode], "m", "x")).toBe(7);
    expect(paramValue.execute([moveNode], "m", "nope")).toBeNull();
    expect(paramValue.execute([], "m", "x")).toBeNull();
  });
});
