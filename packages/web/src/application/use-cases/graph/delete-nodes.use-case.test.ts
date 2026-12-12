import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphNode, ToastGraph } from "@xtc-toaster/contract";
import type { FlowRoot } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import type { EditorRepository } from "../../repositories";
import { DeleteNodesUseCase } from "./delete-nodes.use-case";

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
const links = (repository: EditorRepository) =>
  repository.flow.edges
    .map(
      ({ source, target, targetHandle }) =>
        `${source}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
    )
    .sort();
// in → bl → op → out
const toast = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "bl", type: "blur", data: { radius: 4 } },
    { id: "op", type: "opacity", data: { opacity: 0.5 } },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "in-bl", source: "in", target: "bl" },
    { id: "bl-op", source: "bl", target: "op" },
    { id: "op-out", source: "op", target: "out" },
  ],
});

describe("deleteNodes", () => {
  test("a node in the middle keeps the chain: in → bl → op → out becomes in → op → out", () => {
    const repository = fake(root(toast()));
    new DeleteNodesUseCase(repository).execute(null, {
      nodes: ["bl"],
      edges: [
        { id: "in-bl", source: "in", target: "bl" },
        { id: "bl-op", source: "bl", target: "op" },
      ],
    });
    expect(repository.flow.nodes.map(({ id }) => id)).toEqual([
      "in",
      "op",
      "out",
    ]);
    expect(links(repository)).toEqual(["in>op", "op>out"]);
  });

  test("links alone — they are the only thing gone", () => {
    const repository = fake(root(toast()));
    new DeleteNodesUseCase(repository).execute(null, {
      nodes: [],
      edges: [{ id: "bl-op", source: "bl", target: "op" }],
    });
    expect(repository.flow.nodes).toHaveLength(4);
    expect(links(repository)).toEqual(["in>bl", "op>out"]);
  });

  test("inside a group only the group's inside changes", () => {
    const flow = root({
      version: TOAST_GRAPH_VERSION,
      nodes: [
        { id: "in", type: "input", data: { imageId: null } },
        { id: "out", type: "output", data: {} },
      ] as GraphNode[],
      edges: [{ id: "in-out", source: "in", target: "out" }],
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
    const repository = fake(flow);
    new DeleteNodesUseCase(repository).execute("g1", {
      nodes: ["bl"],
      edges: [
        { id: "gi-bl", source: "gi", target: "bl" },
        { id: "bl-go", source: "bl", target: "go" },
      ],
    });
    expect(repository.flow.nodes.map(({ id }) => id)).toEqual(["in", "out"]);
    const inside = repository.flow.groups[0]!;
    expect(inside.nodes.map(({ id }) => id)).toEqual(["gi", "go"]);
    expect(inside.edges.map(({ source, target }) => `${source}>${target}`)).toEqual([
      "gi>go",
    ]);
  });
});
