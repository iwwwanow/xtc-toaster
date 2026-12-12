import { describe, expect, test } from "bun:test";
import { INITIAL_DATA, TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode } from "@xtc-toaster/contract";
import type { FlowEdge } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import { CreateNodeUseCase } from "./create-node.use-case";
import { InsertOnLinkUseCase } from "./insert-on-link.use-case";

const insertOnLink = new InsertOnLinkUseCase();
const ids = () => {
  let n = 0;
  return { generate: () => `n${++n}` };
};
const createNode = new CreateNodeUseCase(ids());

// in → out, a free blur below; ids as the tests name them
const chain = (...extra: GraphNode[]) => {
  const { nodes, edges } = FlowMapper.toFlow({
    version: TOAST_GRAPH_VERSION,
    nodes: [
      { id: "in", type: "input", data: { imageId: null } },
      { id: "out", type: "output", data: {} },
      { id: "bl", type: "blur", data: { radius: 4 } },
      ...extra,
    ] as GraphNode[],
    edges: [{ id: "in-out", source: "in", target: "out" }],
  });
  return { nodes, edges };
};
const links = (edges: FlowEdge[] | null) =>
  edges
    ?.map(
      ({ source, target, targetHandle }) =>
        `${source}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
    )
    .sort();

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

describe("insertOnLink", () => {
  test("a free node goes into the link: A → node → B", () => {
    const { nodes, edges } = chain();
    expect(links(insertOnLink.execute(nodes, edges, "bl", "in-out"))).toEqual([
      "bl>out",
      "in>bl",
    ]);
  });

  test("the link into a layers row keeps its row", () => {
    const { nodes, edges } = FlowMapper.toFlow(fanOut());
    const free = createNode.execute("blur", { x: 0, y: 0 });
    const result = insertOnLink.execute([...nodes, free], edges, free.id, "nz-cmp");
    expect(links(result)).toContain(`${free.id}>cmp:top`);
    expect(links(result)).toContain(`nz>${free.id}`);
    expect(links(result)).not.toContain("nz>cmp:top");
  });

  test("a layers node takes the link into its top row", () => {
    const { nodes, edges } = chain({
      id: "ly",
      type: "layers",
      data: {
        layers: [
          { id: "a", blendMode: "normal" },
          { id: "b", blendMode: "add" },
        ],
      },
    });
    expect(links(insertOnLink.execute(nodes, edges, "ly", "in-out"))).toEqual([
      "in>ly:a",
      "ly>out",
    ]);
  });

  test("a node with a pixel link stays out", () => {
    const { nodes, edges } = chain();
    const linked = [...edges, { id: "in-bl", source: "in", target: "bl" }];
    expect(insertOnLink.execute(nodes, linked, "bl", "in-out")).toBeNull();
  });

  test("a param link doesn't count — an animated node goes in", () => {
    const { nodes, edges } = chain({
      id: "an",
      type: "animation",
      data: { ...INITIAL_DATA.animation, tracks: [{ id: "t", keys: [] }] },
    } as GraphNode);
    const animated = [
      ...edges,
      {
        id: "bl-an",
        source: "bl",
        sourceHandle: "radius",
        target: "an",
        targetHandle: "t",
      },
    ];
    expect(links(insertOnLink.execute(nodes, animated, "bl", "in-out"))).toEqual([
      "bl>an:t",
      "bl>out",
      "in>bl",
    ]);
  });

  test("input, output, animation and delay never go into a pixel link; a param link takes nothing but a delay", () => {
    const { nodes, edges } = chain(
      {
        id: "an",
        type: "animation",
        data: { ...INITIAL_DATA.animation, tracks: [{ id: "t", keys: [] }] },
      } as GraphNode,
      {
        id: "dl",
        type: "delay",
        data: structuredClone(INITIAL_DATA.delay),
      } as unknown as GraphNode,
    );
    for (const id of ["an", "dl"])
      expect(insertOnLink.execute(nodes, edges, id, "in-out")).toBeNull();
    const param = [
      ...edges,
      {
        id: "p",
        source: "bl",
        sourceHandle: "radius",
        target: "an",
        targetHandle: "t",
      },
    ];
    const move = createNode.execute("move", { x: 0, y: 0 });
    expect(insertOnLink.execute([...nodes, move], param, move.id, "p")).toBeNull();
    expect(insertOnLink.execute(nodes, edges, "bl", "missing")).toBeNull();
  });

  test("a layers node with no rows stays out", () => {
    const { nodes, edges } = chain({
      id: "ly",
      type: "layers",
      data: { layers: [] },
    });
    expect(insertOnLink.execute(nodes, edges, "ly", "in-out")).toBeNull();
  });

  describe("a delay onto a param link", () => {
    const params = (...rows: string[]) =>
      chain(
        {
          id: "an",
          type: "animation",
          data: { ...INITIAL_DATA.animation, tracks: [{ id: "t", keys: [] }] },
        } as GraphNode,
        {
          id: "dl",
          type: "delay",
          data: { frames: 3, rows: rows.map((id) => ({ id })) },
        },
        { id: "v", type: "value", data: { value: 1 } },
      );
    const paramLinks = (edges: FlowEdge[] | null) =>
      edges
        ?.filter(({ sourceHandle }) => sourceHandle)
        .map(
          ({ source, sourceHandle, target, targetHandle }) =>
            `${source}.${sourceHandle}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
        )
        .sort();

    test("goes in through its free row: param → delay → track", () => {
      const { nodes, edges } = params("r1");
      const param = [
        ...edges,
        {
          id: "p",
          source: "bl",
          sourceHandle: "radius",
          target: "an",
          targetHandle: "t",
        },
      ];
      expect(paramLinks(insertOnLink.execute(nodes, param, "dl", "p"))).toEqual([
        "bl.radius>dl:r1",
        "dl.r1>an:t",
      ]);
    });

    test("into a value's input too", () => {
      const { nodes, edges } = params("r1");
      const param = [
        ...edges,
        { id: "p", source: "bl", sourceHandle: "radius", target: "v" },
      ];
      expect(paramLinks(insertOnLink.execute(nodes, param, "dl", "p"))).toEqual([
        "bl.radius>dl:r1",
        "dl.r1>v",
      ]);
    });

    test("a value goes in too: param → value → track, what drove the param drives the value", () => {
      const { nodes, edges } = params("r1");
      const param = [
        ...edges,
        {
          id: "p",
          source: "bl",
          sourceHandle: "radius",
          target: "an",
          targetHandle: "t",
        },
      ];
      expect(paramLinks(insertOnLink.execute(nodes, param, "v", "p"))).toEqual([
        "bl.radius>v",
        "v.value>an:t",
      ]);
      // through a delay row: param → value → delay
      const delayed = [
        ...edges,
        {
          id: "p",
          source: "bl",
          sourceHandle: "radius",
          target: "dl",
          targetHandle: "r1",
        },
      ];
      expect(paramLinks(insertOnLink.execute(nodes, delayed, "v", "p"))).toEqual([
        "bl.radius>v",
        "v.value>dl:r1",
      ]);
    });

    test("a value already linked stays out; a value onto a pixel link too", () => {
      const { nodes, edges } = params("r1");
      const param = [
        ...edges,
        {
          id: "p",
          source: "bl",
          sourceHandle: "radius",
          target: "an",
          targetHandle: "t",
        },
        {
          id: "q",
          source: "v",
          sourceHandle: "value",
          target: "dl",
          targetHandle: "r1",
        },
      ];
      expect(insertOnLink.execute(nodes, param, "v", "p")).toBeNull();
      expect(insertOnLink.execute(nodes, edges, "v", "in-out")).toBeNull();
    });

    test("a delay carrying params takes the next one into its first free row; none free — it stays out", () => {
      const { nodes, edges } = params("r1", "r2");
      const taken = [
        ...edges,
        {
          id: "x",
          source: "v",
          sourceHandle: "value",
          target: "dl",
          targetHandle: "r1",
        },
        {
          id: "p",
          source: "bl",
          sourceHandle: "radius",
          target: "an",
          targetHandle: "t",
        },
      ];
      expect(
        paramLinks(insertOnLink.execute(nodes, taken, "dl", "p")),
      ).toContain("dl.r2>an:t");
      const full = taken.concat({
        id: "y",
        source: "x",
        sourceHandle: "x",
        target: "dl",
        targetHandle: "r2",
      });
      expect(insertOnLink.execute(nodes, full, "dl", "p")).toBeNull();
    });
  });
});
