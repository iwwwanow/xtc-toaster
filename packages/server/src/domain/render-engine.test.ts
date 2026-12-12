import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { BlendMode, GraphEdge, GraphNode, LayerRow } from "@xtc-toaster/contract";
import { GraphError } from "./graph-error";
import { planGraph } from "./render-plan";
import { renderPixels } from "./render-engine";
import type { RenderRow } from "./render-ops";

const input: GraphNode = { id: "in", type: "input", data: { imageId: "image" } };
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

const graph = (nodes: GraphNode[], edges: GraphEdge[]) => ({ version: TOAST_GRAPH_VERSION, nodes, edges });

// a marker per pixel: the filters read what they get and write it back +1, so a shared buffer shows up
const ops = (failOn?: string) => {
  const applied: string[] = [];
  const composed: RenderRow[][] = [];
  return {
    applied,
    composed,
    ops: {
      apply: (node: { id: string }, pixels: Uint8ClampedArray) => {
        applied.push(node.id);
        if (node.id === failOn) throw new Error("lib blew up");
        pixels[0] = (pixels[0]! + 1) % 256;
        return pixels;
      },
      compose: (rows: RenderRow[]) => {
        composed.push(rows);
        const size = rows[0]?.data.length ?? 0;
        return new Uint8ClampedArray(size);
      },
    },
  };
};

const pixels = (value: number) => new Uint8ClampedArray([value, value, value, 255]);

const render = (nodes: GraphNode[], edges: GraphEdge[], value = 7, failOn?: string) => {
  const fake = ops(failOn);
  const result = renderPixels(
    planGraph(graph(nodes, edges), 4),
    { data: pixels(value), width: 1, height: 1 },
    fake.ops,
  );
  return { result, applied: fake.applied, composed: fake.composed };
};

describe("renderPixels: the engine", () => {
  test("a plain input → output: one row, the input's pixels", () => {
    const { result, composed } = render([input, output], [edge("in", "out")]);
    expect(result).toMatchObject({ width: 1, height: 1 });
    expect(composed).toHaveLength(1);
    expect([...composed[0]![0]!.data]).toEqual([7, 7, 7, 255]);
  });

  test("fan-out copies the buffer: a filter's write in one chain doesn't reach the other", () => {
    const fill: GraphNode = { id: "f", type: "fill", data: { color: "#ff0000" } };
    const cmp = layersNode("cmp", [{ blendMode: "normal" }, { blendMode: "normal" }]);
    // top row is the filter's chain, bottom row is the picture itself
    const { composed } = render(
      [input, fill, cmp, output],
      [edge("in", "f"), edge("f", "cmp", "r0"), edge("in", "cmp", "r1"), edge("cmp", "out")],
    );
    // composed[0] is the layers node's own rows; the last call bakes the output from their result
    const rows = composed[0]!;
    expect([...rows[0]!.data]).toEqual([7, 7, 7, 255]);
    expect([...rows[1]!.data]).toEqual([8, 7, 7, 255]);
  });

  test("rows reach compose bottom → top", () => {
    const cmp = layersNode("cmp", [{ blendMode: "add" }, { blendMode: "normal" }]);
    const { composed } = render([input, cmp, output], [edge("in", "cmp", "r0"), edge("in", "cmp", "r1"), edge("cmp", "out")]);
    expect(composed[0]!.map(({ blendMode }) => blendMode)).toEqual(["normal", "add"]);
  });

  test("the chain's opacity multiplies node by node", () => {
    const half = (id: string): GraphNode => ({ id, type: "opacity", data: { opacity: 0.5 } });
    const { composed } = render(
      [input, half("a"), half("b"), output],
      [edge("in", "a"), edge("a", "b"), edge("b", "out")],
    );
    expect(composed[0]![0]!.opacity).toBe(0.25);
  });

  test("a failed filter becomes render_failed on its node", () => {
    const fill: GraphNode = { id: "f", type: "fill", data: { color: "#ff0000" } };
    let error: unknown;
    try {
      render([input, fill, output], [edge("in", "f"), edge("f", "out")], 7, "f");
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(GraphError);
    expect(error).toMatchObject({ key: "error.render_failed", nodeId: "f" });
  });

  test("a GraphError from the ops keeps its key and node", () => {
    const opsWithError = {
      apply: () => {
        throw new GraphError("error.layer_limit", { params: { max: 3 }, nodeId: "f" });
      },
      compose: () => new Uint8ClampedArray(4),
    };
    const fill: GraphNode = { id: "f", type: "fill", data: { color: "#ff0000" } };
    let error: unknown;
    try {
      renderPixels(
        planGraph(graph([input, fill, output], [edge("in", "f"), edge("f", "out")]), 4),
        { data: pixels(7), width: 1, height: 1 },
        opsWithError,
      );
    } catch (caught) {
      error = caught;
    }
    expect(error).toMatchObject({ key: "error.layer_limit", nodeId: "f" });
  });
});
