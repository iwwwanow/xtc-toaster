import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphNode, ToastGraph } from "@xtc-toaster/contract";
import type { FlowRoot } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import type { EditorRepository } from "../../repositories";
import { MoveNodesUseCase } from "./move-nodes.use-case";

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
const positionOf = (repository: EditorRepository, level: string | null, id: string) => {
  const nodes =
    level === null
      ? repository.flow.nodes
      : repository.flow.groups.find(({ id }) => id === level)!.nodes;
  return nodes.find((node) => node.id === id)?.position;
};

// in → nz → out at the root; a group's inside: group input → bl → group output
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
  groups: [
    {
      id: "g1",
      name: "group 1",
      nodes: [
        { id: "gi", type: "groupInput", data: { rows: [] } },
        { id: "bl", type: "blur", data: { radius: 4 } },
        { id: "go", type: "groupOutput", data: {} },
      ] as GraphNode[],
      edges: [
        { id: "gi-bl", source: "gi", target: "bl" },
        { id: "bl-go", source: "bl", target: "go" },
      ],
    },
  ],
});

describe("moveNodes", () => {
  test("the dragged nodes stand where the gesture left them, the rest untouched", () => {
    const repository = fake(root(toast()));
    new MoveNodesUseCase(repository).execute(null, [
      { id: "nz", position: { x: 10, y: 20 } },
    ]);
    expect(positionOf(repository, null, "nz")).toEqual({ x: 10, y: 20 });
    expect(positionOf(repository, null, "in")).toEqual({ x: 0, y: 0 });
  });

  test("inside a group it writes the group's inside", () => {
    const repository = fake(root(toast()));
    new MoveNodesUseCase(repository).execute("g1", [
      { id: "bl", position: { x: -5, y: 7 } },
    ]);
    expect(positionOf(repository, "g1", "bl")).toEqual({ x: -5, y: 7 });
    expect(positionOf(repository, null, "bl")).toBeUndefined();
  });

  test("nothing moved — no write", () => {
    const flow = root(toast());
    const repository = fake(flow);
    new MoveNodesUseCase(repository).execute(null, []);
    expect(repository.flow).toBe(flow);
  });
});
