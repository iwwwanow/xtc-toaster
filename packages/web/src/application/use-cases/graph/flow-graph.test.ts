import { describe, expect, test } from "bun:test";
import { toast2signac } from "@xtc-toaster/toasts";
import {
  INITIAL_DATA,
  TOAST_GRAPH_VERSION,
  type GraphEdge,
  type GraphNode,
} from "@xtc-toaster/contract";
import { MENU_NODE_TYPES, NODE_CATEGORIES, toFlow, toGraph } from "./flow-graph";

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

describe("toFlow", () => {
  test("places nodes left to right by chain order", () => {
    const shuffled = {
      ...toast2signac,
      nodes: [...toast2signac.nodes].reverse(),
    };
    const { nodes } = toFlow(shuffled);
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
      toFlow(bypass).nodes.map(({ id, position }) => [id, position.y]),
    );
    expect(y.in).toBe(y.out!);
    expect(y.nz!).toBeGreaterThan(y.in!);
  });

  test("a fork: a node sits right of everything it pulls, a column stacks top-down", () => {
    const position = Object.fromEntries(
      toFlow(fanOut()).nodes.map(({ id, position }) => [id, position]),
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
      toFlow(graph).nodes.map(({ id, position }) => [id, position]),
    );
    expect(position.nz2!.x).toBe(position.nz!.x);
    expect(position.nz2!.y).toBeGreaterThan(position.nz!.y);
  });

  test("a cycle doesn't hang the layout", () => {
    const graph = fanOut();
    graph.edges.push({ id: "cmp-nz", source: "cmp", target: "nz" });
    expect(toFlow(graph).nodes).toHaveLength(4);
  });

  test("carries targetHandle, a plain edge stays without it", () => {
    const { edges } = toFlow(fanOut());
    expect(edges.find(({ id }) => id === "nz-cmp")).toMatchObject({
      targetHandle: "top",
    });
    expect(edges.find(({ id }) => id === "in-nz")).not.toHaveProperty(
      "targetHandle",
    );
  });

  test("input and output can't be deleted, effects can", () => {
    const deletable = Object.fromEntries(
      toFlow(toast2signac).nodes.map(({ id, deletable }) => [id, deletable]),
    );
    expect(deletable).toEqual({ in: false, nz: undefined, out: false });
  });
});

describe("toGraph", () => {
  test("round-trips a toast", () => {
    const { nodes, edges } = toFlow(toast2signac);
    expect(toGraph(nodes, edges)).toEqual(toast2signac);
  });

  test("strips ui fields", () => {
    const { nodes, edges } = toFlow(toast2signac);
    const withUi = nodes.map((node) => ({
      ...node,
      selected: true,
      measured: { width: 150, height: 40 },
    }));
    const graph = toGraph(
      withUi,
      edges.map((edge) => ({ ...edge, animated: true })),
    );
    expect(graph.nodes[0]).toEqual({
      id: "in",
      type: "input",
      data: { imageId: null },
    });
    expect(graph.edges[0]).toEqual({ id: "in-nz", source: "in", target: "nz" });
  });

  test("no export settings — no field", () => {
    const { nodes, edges } = toFlow(toast2signac);
    expect(toGraph(nodes, edges, {})).not.toHaveProperty("export");
  });
});

describe("layersNode graph", () => {
  test("round-trips through the flow", () => {
    const { nodes, edges } = toFlow(fanOut());
    expect<unknown>(toGraph(nodes, edges)).toEqual(fanOut());
  });

  test("xyflow's null handles don't reach the contract", () => {
    const { nodes, edges } = toFlow(fanOut());
    const fromXyflow = edges.map((edge) => ({
      sourceHandle: null,
      targetHandle: null,
      ...edge,
    }));
    expect(toGraph(nodes, fromXyflow).edges[0]).toEqual({
      id: "in-nz",
      source: "in",
      target: "nz",
    });
  });
});

describe("toFlow rows", () => {
  test("parallel chains of different length run straight — a node in the row of what it pulls", async () => {
    const { toast1degas } = await import("@xtc-toaster/toasts");
    const { nodes, edges } = toFlow(toast1degas);
    const y = Object.fromEntries(
      nodes.map(({ id, position }) => [id, position.y]),
    );
    // every pixel link between two chain nodes is horizontal; only the links out of the input and into the layers
    // node bend (param links into the animation node have a sourceHandle — not part of the chains)
    const bent = edges.filter(
      ({ source, target, sourceHandle }) =>
        !sourceHandle &&
        source !== "in" &&
        target !== "cmp" &&
        y[source] !== y[target],
    );
    expect(bent).toEqual([]);
  });
});

describe("NODE_CATEGORIES", () => {
  test("every menu type in exactly one category", () => {
    const listed = NODE_CATEGORIES.flatMap(
      ({ types }) => types as readonly string[],
    );
    expect(listed.toSorted()).toEqual([...MENU_NODE_TYPES].toSorted());
  });
});

describe("param links", () => {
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

  test("survive toFlow → toGraph", () => {
    const { nodes, edges } = toFlow(animated());
    expect(toGraph(nodes, edges).edges).toEqual(animated().edges);
  });

  test("don't move the chain, the animation node gets a row below it", () => {
    const { nodes } = toFlow(animated());
    const at = Object.fromEntries(
      nodes.map(({ id, position }) => [id, position]),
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
      toFlow(graph).nodes.map(({ id, position }) => [id, position]),
    );
    expect(at.a!.y).toBeGreaterThan(at.b!.y);
  });
});

// in → instance → out; the group's inside: group input → blur → opacity → group output, its params exposed
const grouped = () =>
  toFlow({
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

describe("toFlow with groups", () => {
  test("lays a group's inside out from its group input, the ends not deletable", () => {
    const flow = grouped();
    const inside = flow.groups![0]!.nodes;
    const x = (id: string) => inside.find((node) => node.id === id)!.position.x;
    expect(x("gi")).toBeLessThan(x("bl"));
    expect(x("bl")).toBeLessThan(x("op"));
    expect(x("op")).toBeLessThan(x("go"));
    expect(
      inside
        .filter(({ deletable }) => deletable === false)
        .map(({ id }) => id)
        .sort(),
    ).toEqual(["gi", "go"]);
  });
});
