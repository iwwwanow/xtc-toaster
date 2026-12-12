import { describe, expect, test } from "bun:test";
import { INITIAL_DATA, TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphNode, ToastGraph } from "@xtc-toaster/contract";
import type { FlowRoot } from "../../entities";
import type { EditorRepository } from "../../repositories";
import { ConnectLinkUseCase } from "./connect-link.use-case";
import { FlowMapper } from "../../mappers/flow.mapper";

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
      ({ source, sourceHandle, target, targetHandle }) =>
        `${source}${sourceHandle ? `.${sourceHandle}` : ""}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
    )
    .sort();
const nodeOf = (repository: EditorRepository, id: string) =>
  repository.flow.nodes.find((node) => node.id === id)!;

// in → move → out; move.x and opacity feed nothing yet; the animation's tracks are empty
const toast = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "m", type: "move", data: { x: 1, y: 2 } },
    { id: "op", type: "opacity", data: { opacity: 0.5 } },
    { id: "v", type: "value", data: { value: 0 } },
    { id: "f", type: "factor", data: { factor: 0 } },
    {
      id: "a",
      type: "animation",
      data: {
        ...INITIAL_DATA.animation,
        tracks: [
          { id: "t1", keys: [] },
          { id: "t2", keys: [{ frame: 0, value: 0.3 }] },
        ],
      },
    },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "in-m", source: "in", target: "m" },
    { id: "m-out", source: "m", target: "out" },
  ],
});

describe("connectLink", () => {
  test("a new link is written with xyflow's id for it", () => {
    const repository = fake(root(toast()));
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "m", sourceHandle: "x", target: "v" },
      0,
    );
    expect(links(repository)).toContain("m.x>v");
    expect(repository.flow.edges.at(-1)!.id).toBe("xy-edge__mx-v");
  });

  test("the link already in the target handle goes — one track per track / param", () => {
    const repository = fake(root(toast()));
    const connect = new ConnectLinkUseCase(repository);
    connect.execute(null, { source: "m", sourceHandle: "x", target: "a", targetHandle: "t1" }, 0);
    connect.execute(null, { source: "op", sourceHandle: "opacity", target: "a", targetHandle: "t1" }, 0);
    expect(links(repository)).toEqual([
      "in>m",
      "m>out",
      "op.opacity>a:t1",
    ]);
  });

  test("a reconnect: the edge it was moved from goes, the moved one takes its place", () => {
    const repository = fake(root(toast()));
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "in", target: "op" },
      0,
      "in-m",
    );
    expect(links(repository)).toEqual(["in>op", "m>out"]);
  });

  test("a param into an empty track makes its first key, at the playhead with the param's value", () => {
    const repository = fake(root(toast()));
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "m", sourceHandle: "x", target: "a", targetHandle: "t1" },
      3,
    );
    expect(nodeOf(repository, "a").data).toMatchObject({
      tracks: [
        { id: "t1", keys: [{ frame: 3, value: 1 }] },
        { id: "t2", keys: [{ frame: 0, value: 0.3 }] },
      ],
    });
  });

  test("a track with keys keeps them", () => {
    const repository = fake(root(toast()));
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "m", sourceHandle: "y", target: "a", targetHandle: "t2" },
      3,
    );
    expect(nodeOf(repository, "a").data).toMatchObject({
      tracks: [
        { id: "t1", keys: [] },
        { id: "t2", keys: [{ frame: 0, value: 0.3 }] },
      ],
    });
  });

  test("a param into a value nothing is wired into takes the param's number", () => {
    const repository = fake(root(toast()));
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "op", sourceHandle: "opacity", target: "v" },
      0,
    );
    expect(nodeOf(repository, "v").data).toEqual({ value: 0.5 });
  });

  test("a param into a factor takes where it sits in the param's range", () => {
    const repository = fake(root(toast()));
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "op", sourceHandle: "opacity", target: "f" },
      0,
    );
    expect(nodeOf(repository, "f").data).toEqual({ factor: 0.5 });
  });

  test("a value already wired keeps its number — its one input takes any number of params", () => {
    const repository = fake(root(toast()));
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "m", sourceHandle: "x", target: "v" },
      0,
    );
    new ConnectLinkUseCase(repository).execute(
      null,
      { source: "op", sourceHandle: "opacity", target: "v" },
      0,
    );
    expect(nodeOf(repository, "v").data).toEqual({ value: 1 });
    expect(links(repository)).toEqual([
      "in>m",
      "m.x>v",
      "m>out",
      "op.opacity>v",
    ]);
  });
});
