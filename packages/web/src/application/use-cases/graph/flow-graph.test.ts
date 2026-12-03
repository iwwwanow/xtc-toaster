import { describe, expect, test } from "bun:test";
import { toast2signac } from "@xtc-toaster/toasts";
import { INITIAL_DATA, PARAMS } from "@xtc-toaster/contract";
import {
  TOAST_GRAPH_VERSION,
  type GraphEdge,
  type GraphNode,
} from "@xtc-toaster/contract";
import {
  createNode,
  emptyFlow,
  fromToastFile,
  MENU_NODE_TYPES,
  NODE_CATEGORIES,
  toFlow,
  toGraph,
  toToastFile,
  ToastFileError,
} from "./flow-graph";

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

describe("createNode", () => {
  test("a uuid, the drop position and the initial params", () => {
    const node = createNode("colorNoise", { x: 10, y: 20 });
    expect(node.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(node.position).toEqual({ x: 10, y: 20 });
    expect(node.data).toEqual({
      deviationCoefficient: PARAMS.colorNoise.deviationCoefficient.initial,
    });
  });

  test("a hue mask starts with every param at its initial", () => {
    const { data } = createNode("selectColor", { x: 0, y: 0 });
    expect(data).toEqual({
      hue: PARAMS.selectColor.hue.initial,
      tolerance: PARAMS.selectColor.tolerance.initial,
    });
  });

  test("a y-rotation starts with every param at its initial", () => {
    const { data } = createNode("turn3d", { x: 0, y: 0 });
    expect(data).toEqual({
      angle: PARAMS.turn3d.angle.initial,
      focalLength: PARAMS.turn3d.focalLength.initial,
    });
  });

  test.each([
    "blur",
    "selectVivid",
    "selectBright",
    "move",
    "rotate",
    "scale",
    "skew",
    "corners",
    "opacity",
  ] as const)("%s starts with every param at its initial", (type) => {
    const initials = Object.fromEntries(
      Object.entries(PARAMS[type]).map(([name, { initial }]) => [
        name,
        initial,
      ]),
    );
    expect<unknown>(createNode(type, { x: 0, y: 0 }).data).toEqual(initials);
  });

  test("an isolate channel starts on red", () => {
    expect(createNode("channel", { x: 0, y: 0 }).data).toEqual({
      channel: "red",
    });
  });

  test.each(["matrix", "fill", "tint"] as const)(
    "%s starts with its INITIAL_DATA",
    (type) => {
      expect<unknown>(createNode(type, { x: 0, y: 0 }).data).toEqual(
        INITIAL_DATA[type],
      );
    },
  );

  test("two homographies don't share one matrix array", () => {
    const a = createNode("matrix", { x: 0, y: 0 });
    const b = createNode("matrix", { x: 0, y: 0 });
    expect((a.data as { matrix: number[] }).matrix).not.toBe(
      (b.data as { matrix: number[] }).matrix,
    );
  });

  // every menu node, dropped as is, is a valid graph node — the server accepts it
  test.each(MENU_NODE_TYPES)("a dropped %s passes the contract", (type) => {
    const nodes = [createNode(type, { x: 0, y: 0 })];
    expect(() => toGraph(nodes, [])).not.toThrow();
  });

  test("value and factor are in the menu, in a group of their own", () => {
    expect(NODE_CATEGORIES.find(({ name }) => name === "value")?.types).toEqual(
      ["value", "factor"],
    );
    expect(createNode("value", { x: 0, y: 0 }).data).toEqual({ value: 0 });
    expect(createNode("factor", { x: 0, y: 0 }).data).toEqual({ factor: 0.5 });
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

describe("toast file", () => {
  const IMAGE_ID = "3f6c1a52-8e0b-4c1d-9a7e-2b5f4d6e8a90";
  const withImage = () => {
    const { nodes, edges } = toFlow(toast2signac);
    return {
      nodes: nodes.map((node) =>
        node.type === "input" ? { ...node, data: { imageId: IMAGE_ID } } : node,
      ),
      edges,
    };
  };
  const inputData = (nodes: ReturnType<typeof toFlow>["nodes"]) =>
    nodes.find((node) => node.type === "input")?.data;

  test("export drops the picture and ui fields — the graph only", () => {
    const { nodes, edges } = withImage();
    const file = JSON.parse(toToastFile(nodes, edges));
    expect(file).toEqual({ ...toast2signac });
    expect(JSON.stringify(file)).not.toContain(IMAGE_ID);
  });

  test("export → import round trip keeps the graph, the current picture stays in the input", () => {
    const { nodes, edges } = withImage();
    const imported = fromToastFile(toToastFile(nodes, edges), IMAGE_ID);
    expect(toGraph(imported.nodes, imported.edges)).toEqual(
      toGraph(nodes, edges),
    );
    expect(inputData(imported.nodes)).toEqual({ imageId: IMAGE_ID });
  });

  test("import rebuilds the layout by chain order", () => {
    const { nodes } = fromToastFile(JSON.stringify(toast2signac), null);
    expect(nodes.map(({ position }) => position)).toEqual(
      toFlow(toast2signac).nodes.map(({ position }) => position),
    );
  });

  const onlyInput = toast2signac.nodes.filter(({ type }) => type === "input");
  test.each([
    ["not json", "{", "not a json file"],
    ["another json", JSON.stringify({ hello: "world" }), "not a toast file"],
    [
      "a param out of range",
      JSON.stringify({
        ...toast2signac,
        nodes: toast2signac.nodes.map((node) =>
          node.type === "colorNoise"
            ? { ...node, data: { deviationCoefficient: 2 } }
            : node,
        ),
      }),
      "not a toast file",
    ],
    [
      "a newer version",
      JSON.stringify({ ...toast2signac, version: 2 }),
      "not a toast file",
    ],
    [
      "no output",
      JSON.stringify({ ...toast2signac, nodes: onlyInput, edges: [] }),
      "a toast needs exactly one input and one output",
    ],
    [
      "two inputs",
      JSON.stringify({
        ...toast2signac,
        nodes: [...toast2signac.nodes, { ...onlyInput[0], id: "in2" }],
      }),
      "a toast needs exactly one input and one output",
    ],
    [
      "a cycle",
      JSON.stringify({
        ...fanOut(),
        edges: [
          ...fanOut().edges.slice(1),
          { id: "cmp-nz", source: "cmp", target: "nz" },
        ],
      }),
      "the graph loops",
    ],
    [
      "duplicate ids",
      JSON.stringify({
        ...toast2signac,
        nodes: toast2signac.nodes.map((node) =>
          node.type === "selectColor" ? { ...node, id: "nz" } : node,
        ),
      }),
      "duplicate node id",
    ],
  ])("import rejects %s with a message for the ui", (_, text, message) => {
    expect(() => fromToastFile(text, null)).toThrow(
      new ToastFileError(message),
    );
  });
});

describe("emptyFlow", () => {
  test("input → output, the picture kept, both undeletable", () => {
    const { nodes, edges } = emptyFlow("img-1");
    expect(
      nodes.map(({ type, data, deletable }) => ({ type, data, deletable })),
    ).toEqual([
      { type: "input", data: { imageId: "img-1" }, deletable: false },
      { type: "output", data: {}, deletable: false },
    ]);
    expect(edges).toEqual([{ id: "in-out", source: "in", target: "out" }]);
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

  test("survive export → import, keys and the export settings too", () => {
    const graph = {
      ...animated(),
      export: {
        format: "mp4" as const,
        loop: { seconds: 2.5, wholeCycles: false },
      },
    };
    const node = graph.nodes.find(({ type }) => type === "animation")!;
    if (node.type === "animation")
      node.data.tracks[0]!.keys = [{ frame: 9, value: 3 }];
    const flow = toFlow(graph);
    expect(flow.export).toEqual(graph.export);
    const imported = fromToastFile(
      toToastFile(flow.nodes, flow.edges, flow.export),
      null,
    );
    expect(toGraph(imported.nodes, imported.edges).edges).toEqual(graph.edges);
    expect(imported.nodes.find(({ id }) => id === "a")!.data).toEqual(
      node.data,
    );
    expect(imported.export).toEqual(graph.export);
  });

  test("no export settings — no field in the toast", () => {
    const { nodes, edges } = toFlow(animated());
    expect(JSON.parse(toToastFile(nodes, edges, {}))).not.toHaveProperty(
      "export",
    );
    expect(toGraph(nodes, edges, {})).not.toHaveProperty("export");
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
