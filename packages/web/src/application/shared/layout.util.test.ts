import { describe, expect, test } from "bun:test";
import { toast2signac } from "@xtc-toaster/toasts";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode, ToastGraph } from "@xtc-toaster/contract";
import { layout } from "./layout.util";

// input fans out: one row straight, one through hue noise; the layers node into the output
const fanOut = (): ToastGraph => ({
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

describe("layout", () => {
  test("places nodes left to right by chain order", () => {
    const shuffled = {
      ...toast2signac,
      nodes: [...toast2signac.nodes].reverse(),
    };
    const nodes = layout(shuffled);
    const x = Object.fromEntries(
      nodes.map(({ id, position }) => [id, position.x]),
    );
    expect(x.in!).toBeLessThan(x.nz!);
    expect(x.nz!).toBeLessThan(x.out!);
  });

  test("puts nodes off the chain into a row below", () => {
    const bypass = {
      ...toast2signac,
      edges: [{ id: "in-out", source: "in", target: "out" }],
    };
    const y = Object.fromEntries(
      layout(bypass).map(({ id, position }) => [id, position.y]),
    );
    expect(y.in).toBe(y.out!);
    expect(y.nz!).toBeGreaterThan(y.in!);
  });

  test("a fork: a node sits right of everything it pulls, a column stacks top-down", () => {
    const position = Object.fromEntries(
      layout(fanOut()).map(({ id, position }) => [id, position]),
    );
    // cmp pulls in directly and through nz — the longest path puts it after nz
    expect(position.in!.x).toBeLessThan(position.nz!.x);
    expect(position.nz!.x).toBeLessThan(position.cmp!.x);
    expect(position.cmp!.x).toBeLessThan(position.out!.x);
  });

  test("two nodes at one depth stack in one column", () => {
    const graph = fanOut();
    graph.nodes.splice(2, 0, {
      id: "nz2",
      type: "colorNoise",
      data: { deviationCoefficient: 0.1 },
    });
    graph.edges.push({ id: "in-nz2", source: "in", target: "nz2" });
    const position = Object.fromEntries(
      layout(graph).map(({ id, position }) => [id, position]),
    );
    expect(position.nz2!.x).toBe(position.nz!.x);
    expect(position.nz2!.y).toBeGreaterThan(position.nz!.y);
  });

  test("a cycle doesn't hang the layout", () => {
    const graph = fanOut();
    graph.edges.push({ id: "cmp-nz", source: "cmp", target: "nz" });
    expect(layout(graph)).toHaveLength(4);
  });
});

describe("parallel chains", () => {
  test("of different length run straight — a node in the row of what it pulls", async () => {
    const { toast1degas } = await import("@xtc-toaster/toasts");
    const nodes = layout(toast1degas);
    const y = Object.fromEntries(
      nodes.map(({ id, position }) => [id, position.y]),
    );
    // every pixel link between two chain nodes is horizontal; only the links out of the input and into the layers
    // node bend (param links into the animation node have a sourceHandle — not part of the chains)
    const bent = toast1degas.edges.filter(
      ({ source, target, sourceHandle }) =>
        !sourceHandle &&
        source !== "in" &&
        target !== "cmp" &&
        y[source] !== y[target],
    );
    expect(bent).toEqual([]);
  });
});

describe("param links", () => {
  const animated = (): ToastGraph => ({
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

  test("don't move the chain, the animation node gets a row below it", () => {
    const at = Object.fromEntries(
      layout(animated()).map(({ id, position }) => [id, position]),
    );
    expect(at.out!.y).toBe(at.in!.y);
    expect(at.out!.x).toBeGreaterThan(at.m!.x);
    expect(at.a!.y).toBeGreaterThan(at.in!.y);
    expect(at.a!.x).toBeGreaterThan(at.m!.x); // right of its params: the wires don't loop back
  });

  test("the animation node doesn't overlap unlinked nodes", () => {
    const graph = animated();
    graph.nodes.push({ id: "b", type: "blur", data: { radius: 1 } });
    const at = Object.fromEntries(
      layout(graph).map(({ id, position }) => [id, position]),
    );
    expect(at.a!.y).toBeGreaterThan(at.b!.y);
  });
});

// in → instance → out; the group's inside: group input → blur → opacity → group output, its params exposed
const grouped = (): ToastGraph => ({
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

describe("a group's inside", () => {
  test("is laid out from its group input", () => {
    const group = grouped().groups![0]!;
    const inside = layout({ nodes: group.nodes, edges: group.edges });
    const x = (id: string) => inside.find((node) => node.id === id)!.position.x;
    expect(x("gi")).toBeLessThan(x("bl"));
    expect(x("bl")).toBeLessThan(x("op"));
    expect(x("op")).toBeLessThan(x("go"));
  });
});
