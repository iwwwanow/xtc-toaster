import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphNode, ToastGraph } from "@xtc-toaster/contract";
import type { FlowRoot } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import type { EditorRepository } from "../../repositories";
import { UnlinkUseCase } from "./unlink.use-case";

const fake = (flow: FlowRoot): EditorRepository => {
  let current = flow;
  return {
    get flow() {
      return current;
    },
    write(next) {
      current = next;
    },
    get export() {
      return current.export ?? {};
    },
    writeExport(settings) {
      current = { ...current, export: settings };
    },
  };
};
const root = (graph: ToastGraph): FlowRoot => {
  const flow = FlowMapper.toFlow(graph);
  return { nodes: flow.nodes, edges: flow.edges, groups: flow.groups ?? [] };
};
const toast = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "nz", type: "colorNoise", data: { deviationCoefficient: 0.5 } },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "in-nz", source: "in", target: "nz" },
    { id: "nz-out", source: "nz", target: "out" },
  ],
});

describe("unlink", () => {
  test("the link goes, its nodes stay", () => {
    const repository = fake(root(toast()));
    new UnlinkUseCase(repository).execute(null, "in-nz");
    expect(repository.flow.nodes).toHaveLength(3);
    expect(repository.flow.edges.map(({ id }) => id)).toEqual(["nz-out"]);
  });

  test("a link that isn't there — nothing changes", () => {
    const flow = root(toast());
    const repository = fake(flow);
    new UnlinkUseCase(repository).execute(null, "gone");
    expect(repository.flow.edges).toHaveLength(2);
    expect(repository.flow.edges.map(({ id }) => id)).toEqual([
      "in-nz",
      "nz-out",
    ]);
  });
});
