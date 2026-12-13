import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { BlendMode, GraphEdge, GraphNode, LayerRow } from "@xtc-toaster/contract";
import { GraphError } from "./graph-error";
import { planGraph } from "./render-plan";

const input: GraphNode = { id: "in", type: "input", data: { imageId: "image" } };
const colorNoise: GraphNode = { id: "nz", type: "colorNoise", data: { deviationCoefficient: 0.5 } };
const output: GraphNode = { id: "out", type: "output", data: {} };

const layersNode = (id: string, rows: Array<Partial<LayerRow> & { blendMode: BlendMode }>): GraphNode => ({
  id,
  type: "layers",
  data: { layers: rows.map((row, index) => ({ id: `r${index}`, ...row })) },
});

const edge = (source: string, target: string, targetHandle?: string): GraphEdge => ({
  id: `${source}-${target}${targetHandle ? `-${targetHandle}` : ""}`,
  source,
  target,
  ...(targetHandle && { targetHandle }),
});

const plan = (nodes: GraphNode[], edges: GraphEdge[], maxLayers = 4) =>
  planGraph({ version: TOAST_GRAPH_VERSION, nodes, edges }, maxLayers);

// the error itself, or null — the assertions read the key and the node
const caught = (run: () => unknown) => {
  try {
    run();
    return null;
  } catch (error) {
    return error;
  }
};

describe("planGraph: the walk from the output", () => {
  test("only the nodes on the way are pulled; a dead end is not", () => {
    const found = plan([input, colorNoise, output], [edge("in", "out"), edge("in", "nz")]);
    expect([...found.pulls]).toEqual([["in", 1]]);
    expect(found.inputId).toBe("in");
    expect(found.outputId).toBe("out");
  });

  test("a node pulled by several links counts them", () => {
    const cmp = layersNode("cmp", [{ blendMode: "normal" }, { blendMode: "normal" }]);
    const found = plan(
      [input, cmp, output],
      [edge("in", "cmp", "r0"), edge("in", "cmp", "r1"), edge("cmp", "out")],
    );
    expect(found.pulls.get("in")).toBe(2);
    expect(found.pulls.get("cmp")).toBe(1);
  });

  test("a hidden row's chain is not pulled", () => {
    const fill: GraphNode = { id: "f", type: "fill", data: { color: "#ff0000" } };
    const cmp = layersNode("cmp", [{ blendMode: "normal", visible: false }, { blendMode: "normal" }]);
    const found = plan(
      [input, fill, cmp, output],
      [edge("in", "f"), edge("f", "cmp", "r0"), edge("in", "cmp", "r1"), edge("cmp", "out")],
    );
    expect(found.pulls.get("f")).toBeUndefined();
    expect(found.pulls.get("in")).toBe(1);
  });
});

describe("planGraph: refuses before any pixel work", () => {
  test.each([
    ["an output without a link", [input, output], [], "out", "error.no_path"],
    ["a chain not reaching the input", [input, colorNoise, output], [edge("nz", "out")], "nz", "error.no_path"],
    [
      "a layers node without a linked row",
      [input, layersNode("cmp", [{ blendMode: "normal" }]), output],
      [edge("cmp", "out")],
      "cmp",
      "error.link_layer",
    ],
    [
      "all rows hidden",
      [input, layersNode("cmp", [{ blendMode: "normal", visible: false }]), output],
      [edge("in", "cmp", "r0"), edge("cmp", "out")],
      "cmp",
      "error.show_layer",
    ],
  ])("rejects %s, pointing at the node", (_, nodes, edges, nodeId, key) => {
    const error = caught(() => plan(nodes as GraphNode[], edges as GraphEdge[]));
    expect(error).toBeInstanceOf(GraphError);
    expect(error).toMatchObject({ key, nodeId });
  });
});

describe("planGraph: the layer cap", () => {
  const rows = (count: number) => {
    const cmp = layersNode("cmp", Array.from({ length: count }, () => ({ blendMode: "normal" as BlendMode })));
    const edges = [edge("cmp", "out"), ...Array.from({ length: count }, (_, row) => edge("in", "cmp", `r${row}`))];
    return { cmp, edges };
  };

  test("the cap passes at the limit, one more fails with the limit", () => {
    const atCap = rows(4);
    expect(caught(() => plan([input, atCap.cmp, output], atCap.edges, 4))).toBeNull();

    const over = rows(5);
    const error = caught(() => plan([input, over.cmp, output], over.edges, 4));
    expect(error).toMatchObject({ key: "error.layer_limit", nodeId: "cmp", options: { params: { max: 4 } } });
  });

  test("the cap comes from the caller", () => {
    const { cmp, edges } = rows(3);
    expect(caught(() => plan([input, cmp, output], edges, 2))).toMatchObject({ key: "error.layer_limit" });
  });

  test("hidden rows don't count", () => {
    const cmp = layersNode("cmp", [
      { blendMode: "normal", visible: false },
      { blendMode: "normal" },
      { blendMode: "normal" },
    ]);
    const edges = [edge("in", "cmp", "r0"), edge("in", "cmp", "r1"), edge("in", "cmp", "r2"), edge("cmp", "out")];
    expect(caught(() => plan([input, cmp, output], edges, 2))).toBeNull();
  });

  test("counted over all layers nodes — nesting doesn't bypass it", () => {
    const inner = layersNode("inner", [{ blendMode: "normal" }, { blendMode: "normal" }]);
    const outer = layersNode("outer", [{ blendMode: "normal" }, { blendMode: "normal" }]);
    const edges = [
      edge("in", "inner", "r0"),
      edge("in", "inner", "r1"),
      edge("inner", "outer", "r0"),
      edge("in", "outer", "r1"),
      edge("outer", "out"),
    ];
    expect(caught(() => plan([input, inner, outer, output], edges, 3))).toMatchObject({
      key: "error.layer_limit",
      nodeId: "inner",
    });
    expect(caught(() => plan([input, inner, outer, output], edges, 4))).toBeNull();
  });
});
