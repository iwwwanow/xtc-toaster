import { describe, expect, test } from "bun:test";
import { EmptyFlowUseCase } from "./empty-flow.use-case";

const emptyFlow = new EmptyFlowUseCase();

describe("emptyFlow", () => {
  test("input → output, the picture kept, both undeletable", () => {
    const { nodes, edges } = emptyFlow.execute("img-1");
    expect(
      nodes.map(({ type, data, deletable }) => ({ type, data, deletable })),
    ).toEqual([
      { type: "input", data: { imageId: "img-1" }, deletable: false },
      { type: "output", data: {}, deletable: false },
    ]);
    expect(edges).toEqual([{ id: "in-out", source: "in", target: "out" }]);
  });
});
