import { describe, expect, test } from "bun:test";
import type { FlowEdge } from "../../entities";
import { RemoveRowEdgesUseCase } from "./remove-row-edges.use-case";

const removeRowEdges = new RemoveRowEdgesUseCase();

describe("removeRowEdges", () => {
  test("removing a row drops only its link", () => {
    const edges = [
      { id: "1", source: "x", target: "cmp", targetHandle: "a" },
      { id: "2", source: "y", target: "cmp", targetHandle: "b" },
      { id: "3", source: "x", target: "other", targetHandle: "a" },
    ] as FlowEdge[];
    expect(
      removeRowEdges
        .execute(edges, "cmp", "a")
        .map(({ id }) => id),
    ).toEqual(["2", "3"]);
  });
});
