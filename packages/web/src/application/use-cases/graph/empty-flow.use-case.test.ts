import { describe, expect, test } from "bun:test";
import { EmptyFlowUseCase } from "./empty-flow.use-case";

const emptyFlow = new EmptyFlowUseCase();

describe("emptyFlow", () => {
  test("input → output, the picture kept", () => {
    const { nodes, edges } = emptyFlow.execute("img-1");
    expect(nodes.map(({ type, data }) => ({ type, data }))).toEqual([
      { type: "input", data: { imageId: "img-1" } },
      { type: "output", data: {} },
    ]);
    expect(edges).toEqual([{ id: "in-out", source: "in", target: "out" }]);
  });
});
