import { describe, expect, test } from "bun:test";
import type { FlowEdge } from "../../entities";
import { WithLinkUseCase } from "./with-link.use-case";

const withLink = new WithLinkUseCase();
const ids = (edges: FlowEdge[]) => edges.map(({ id }) => id);

// in → nz → cmp:top, in → cmp:bottom, cmp → out
const fanOut = () => [
  { id: "in-nz", source: "in", target: "nz" },
  { id: "nz-cmp", source: "nz", target: "cmp", targetHandle: "top" },
  { id: "in-cmp", source: "in", target: "cmp", targetHandle: "bottom" },
  { id: "cmp-out", source: "cmp", target: "out" },
];

describe("withLink", () => {
  test("the link comes in place of the one at its target, under xyflow's id", () => {
    const next = withLink.execute(fanOut(), { source: "nz", target: "out" });
    expect(ids(next)).toEqual([
      "in-nz",
      "nz-cmp",
      "in-cmp",
      "xy-edge__nz-out",
    ]);
    expect(next.at(-1)).toEqual({ id: "xy-edge__nz-out", source: "nz", target: "out" });
  });

  test("a layers row is carried, the link there goes", () => {
    const next = withLink.execute(fanOut(), {
      source: "in",
      target: "cmp",
      targetHandle: "top",
    });
    expect(next.filter(({ target }) => target === "cmp")).toEqual([
      { id: "in-cmp", source: "in", target: "cmp", targetHandle: "bottom" },
      { id: "xy-edge__in-cmptop", source: "in", target: "cmp", targetHandle: "top" },
    ]);
  });

  test("`keep` — the moved link goes, the one it lands on too", () => {
    const next = withLink.execute(
      fanOut(),
      { source: "nz", target: "cmp", targetHandle: "bottom" },
      "nz-cmp",
    );
    expect(ids(next)).toEqual([
      "in-nz",
      "cmp-out",
      "xy-edge__nz-cmpbottom",
    ]);
  });

  test("a param into a value's unnamed input leaves the other params", () => {
    const edges = [
      { id: "x-v", source: "mv", sourceHandle: "x", target: "v" },
    ];
    const next = withLink.execute(edges, {
      source: "rt",
      sourceHandle: "angle",
      target: "v",
    });
    expect(ids(next)).toEqual(["x-v", "xy-edge__rtangle-v"]);
  });
});
