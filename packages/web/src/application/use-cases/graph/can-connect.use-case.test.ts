import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode } from "@xtc-toaster/contract";
import { FlowMapper } from "../../mappers/flow.mapper";
import { ScopeMapper } from "../../mappers/scope.mapper";
import { CreateNodeUseCase } from "./create-node.use-case";
import { CanConnectUseCase } from "./can-connect.use-case";

const canConnect = new CanConnectUseCase();
const ids = () => {
  let n = 0;
  return { generate: () => `n${++n}` };
};
const createNode = new CreateNodeUseCase(ids());

// input fans out: one row straight, one through hue noise; the layers node into the output
const fanOut = () => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "nz", type: "colorNoise", data: { deviationCoefficient: 0.5 } },
    {
      id: "cmp",
      type: "layers",
      data: {
        layers: [
          { id: "top", blendMode: "add" },
          { id: "bottom", blendMode: "normal" },
        ],
      },
    },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "in-nz", source: "in", target: "nz" },
    { id: "nz-cmp", source: "nz", target: "cmp", targetHandle: "top" },
    { id: "in-cmp", source: "in", target: "cmp", targetHandle: "bottom" },
    { id: "cmp-out", source: "cmp", target: "out" },
  ] as GraphEdge[],
});

// in → move → out, move.x into track t1 of the animation node
const animated = () => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "m", type: "move", data: { x: 1, y: 2 } },
    {
      id: "a",
      type: "animation",
      data: {
        fps: 24,
        frames: 4,
        tracks: [
          { id: "t1", keys: [] },
          { id: "t2", keys: [] },
        ],
      },
    },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "1", source: "in", target: "m" },
    { id: "2", source: "m", target: "out" },
    {
      id: "3",
      source: "m",
      sourceHandle: "x",
      target: "a",
      targetHandle: "t1",
    },
  ] as GraphEdge[],
});

// in → mv → rt → out; move.x already wired into the value
const values = () =>
  FlowMapper.toFlow({
    version: TOAST_GRAPH_VERSION,
    nodes: [
      { id: "in", type: "input", data: { imageId: null } },
      { id: "mv", type: "move", data: { x: 0, y: 0 } },
      { id: "rt", type: "rotate", data: { angle: 0 } },
      { id: "v", type: "value", data: { value: 10 } },
      { id: "v2", type: "value", data: { value: 0 } },
      { id: "out", type: "output", data: {} },
    ] as GraphNode[],
    edges: [
      { id: "in-mv", source: "in", target: "mv" },
      { id: "mv-rt", source: "mv", target: "rt" },
      { id: "rt-out", source: "rt", target: "out" },
      { id: "x-v", source: "mv", sourceHandle: "x", target: "v" },
    ] as GraphEdge[],
  });

// in → instance → out; the group's inside: group input → blur → opacity → group output, its params exposed
const grouped = () =>
  FlowMapper.toFlow({
    version: TOAST_GRAPH_VERSION,
    nodes: [
      { id: "in", type: "input", data: { imageId: null } },
      {
        id: "inst",
        type: "group",
        data: { group: "g", params: { "row-1": 0.25 } },
      },
      { id: "out", type: "output", data: {} },
      { id: "v", type: "value", data: { value: 7 } },
    ],
    edges: [
      { id: "1", source: "in", target: "inst" },
      { id: "2", source: "inst", target: "out" },
      { id: "3", source: "inst", sourceHandle: "row-2", target: "v" },
    ],
    groups: [
      {
        id: "g",
        name: "group 1",
        nodes: [
          {
            id: "gi",
            type: "groupInput",
            data: { rows: [{ id: "row-1" }, { id: "row-2" }] },
          },
          { id: "bl", type: "blur", data: { radius: 4 } },
          { id: "op", type: "opacity", data: { opacity: 0.5 } },
          { id: "go", type: "groupOutput", data: {} },
        ],
        edges: [
          { id: "gi-bl", source: "gi", target: "bl" },
          { id: "bl-op", source: "bl", target: "op" },
          { id: "op-go", source: "op", target: "go" },
          {
            id: "op-gi",
            source: "op",
            sourceHandle: "opacity",
            target: "gi",
            targetHandle: "row-1",
          },
          {
            id: "bl-gi",
            source: "bl",
            sourceHandle: "radius",
            target: "gi",
            targetHandle: "row-2",
          },
        ],
      },
    ],
  });

describe("drawing links", () => {
  const flow = () => FlowMapper.toFlow(fanOut());
  const link = (
    source: string,
    target: string,
    targetHandle: string | null = null,
  ) => ({ source, target, targetHandle });

  test.each([
    ["into a free row", link("nz", "cmp", "bottom")],
    ["onto a taken input — it replaces the link", link("in", "out")],
    ["the same output into a second node", link("in", "cmp", "top")],
  ])("allows %s", (_, connection) => {
    const { nodes, edges } = flow();
    expect(canConnect.execute(nodes, edges, connection)).toBe(true);
  });

  test.each([
    ["a cycle", link("cmp", "nz")],
    ["a link into the input", link("nz", "in")],
    ["a link to itself", link("nz", "nz")],
    ["a layers link without a row", link("nz", "cmp")],
  ])("refuses %s", (_, connection) => {
    const { nodes, edges } = flow();
    expect(canConnect.execute(nodes, edges, connection)).toBe(false);
  });
});

describe("param links into tracks", () => {
  test("a param into a track yes, into a pixel input or a pixel link into a track no", () => {
    const { nodes, edges } = FlowMapper.toFlow(animated());
    const param = {
      source: "m",
      sourceHandle: "y",
      target: "a",
      targetHandle: "t2",
    };
    expect(canConnect.execute(nodes, edges, param)).toBe(true);
    expect(
      canConnect.execute(nodes, edges, {
        source: "m",
        sourceHandle: "y",
        target: "out",
        targetHandle: null,
      }),
    ).toBe(false);
    expect(
      canConnect.execute(nodes, edges, {
        source: "m",
        sourceHandle: null,
        target: "a",
        targetHandle: "t2",
      }),
    ).toBe(false);
  });
});

describe("param links into a value", () => {
  const param = (source: string, sourceHandle: string, target: string) => ({
    source,
    sourceHandle,
    target,
    targetHandle: null,
  });

  test("a second param joins the first — the value's input takes many", () => {
    const { nodes, edges } = values();
    expect(canConnect.execute(nodes, edges, param("rt", "angle", "v"))).toBe(
      true,
    );
  });

  test("a pixel wire into a value is refused, a value's number into another value is not", () => {
    const { nodes, edges } = values();
    expect(
      canConnect.execute(nodes, edges, {
        source: "mv",
        target: "v",
        targetHandle: null,
      }),
    ).toBe(false);
    expect(canConnect.execute(nodes, edges, param("v", "value", "v2"))).toBe(
      true,
    );
  });

  test("a factor takes params the same way: many in, no pixels", () => {
    const { nodes, edges } = values();
    const factor = createNode.execute("factor", { x: 0, y: 0 });
    const all = [...nodes, factor];
    // move.x leaves the value for the factor — one place per param
    const joined = [
      ...edges.filter(({ id }) => id !== "x-v"),
      { id: "x-f", source: "mv", sourceHandle: "x", target: factor.id },
    ];
    expect(
      canConnect.execute(all, joined, param("rt", "angle", factor.id)),
    ).toBe(true);
    expect(
      canConnect.execute(all, edges, {
        source: "mv",
        target: factor.id,
        targetHandle: null,
      }),
    ).toBe(false);
  });
});

describe("links inside a group", () => {
  test("judged with every instance: a cycle inside refused, a link to the group output fine", () => {
    const flow = grouped();
    const definition = flow.groups![0]!;
    const scope = ScopeMapper.of(flow, definition.id);
    expect(
      canConnect.execute(
        definition.nodes,
        definition.edges,
        { source: "op", target: "bl" },
        scope,
      ),
    ).toBe(false);
    expect(
      canConnect.execute(
        definition.nodes,
        definition.edges,
        { source: "bl", target: "go" },
        scope,
      ),
    ).toBe(true);
    // the group output takes nothing out of it
    expect(
      canConnect.execute(
        definition.nodes,
        definition.edges,
        { source: "go", target: "bl" },
        scope,
      ),
    ).toBe(false);
  });

  test("at the root, a link out of an instance's exposed param is a param link", () => {
    const flow = grouped();
    const scope = ScopeMapper.of(flow, null);
    const edges = flow.edges.filter(({ target }) => target !== "v");
    expect(
      canConnect.execute(
        flow.nodes,
        edges,
        { source: "inst", sourceHandle: "row-2", target: "v" },
        scope,
      ),
    ).toBe(true);
    expect(
      canConnect.execute(
        flow.nodes,
        edges,
        { source: "inst", sourceHandle: "row-3", target: "v" },
        scope,
      ),
    ).toBe(false);
  });

  test("inside, a param wired into the group input's free row is exposed; into the group output — refused", () => {
    const flow = grouped();
    const definition = flow.groups![0]!;
    const scope = ScopeMapper.of(flow, definition.id);
    const expose = {
      source: "op",
      sourceHandle: "opacity",
      target: "gi",
      targetHandle: "row-1",
    };
    expect(
      canConnect.execute(
        definition.nodes,
        definition.edges,
        expose,
        scope,
      ),
    ).toBe(true);
    expect(
      canConnect.execute(
        definition.nodes,
        definition.edges,
        { ...expose, targetHandle: "ghost" },
        scope,
      ),
    ).toBe(false);
    expect(
      canConnect.execute(
        definition.nodes,
        definition.edges,
        { source: "op", sourceHandle: "opacity", target: "go" },
        scope,
      ),
    ).toBe(false);
  });
});
