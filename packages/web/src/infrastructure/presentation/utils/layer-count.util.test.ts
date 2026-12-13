import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type {
  GraphEdge,
  GraphNode,
  LayerRow,
  ToastGraph,
} from "@xtc-toaster/contract";
import { countLayers } from "./layer-count.util";

const input: GraphNode = { id: "in", type: "input", data: { imageId: null } };
const output: GraphNode = { id: "out", type: "output", data: {} };
const layersNode = (id: string, rows: LayerRow[]): GraphNode => ({
  id,
  type: "layers",
  data: { layers: rows },
});
const row = (id: string, visible?: boolean): LayerRow => ({
  id,
  blendMode: "normal",
  ...(visible !== undefined && { visible }),
});
const link = (source: string, target: string, targetHandle?: string): GraphEdge => ({
  id: `${source}-${target}-${targetHandle ?? ""}`,
  source,
  target,
  ...(targetHandle && { targetHandle }),
});
const graph = (nodes: GraphNode[], edges: GraphEdge[]): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes,
  edges,
});

describe("countLayers", () => {
  test("a toast without layers nodes has no layers", () => {
    expect(countLayers(graph([input, output], [link("in", "out")]))).toBe(0);
  });

  test("the linked rows of every layers node on the way add up — the cap is per render, not per node", () => {
    const one = layersNode("one", [row("a"), row("b")]);
    const two = layersNode("two", [row("c")]);
    expect(
      countLayers(
        graph(
          [input, one, two, output],
          [
            link("in", "one", "a"),
            link("in", "one", "b"),
            link("one", "two", "c"),
            link("two", "out"),
          ],
        ),
      ),
    ).toBe(3);
  });

  test("a hidden row is no layer of the render, even when it is linked", () => {
    expect(
      countLayers(
        graph(
          [input, layersNode("one", [row("a"), row("b", false)]), output],
          [link("in", "one", "a"), link("in", "one", "b"), link("one", "out")],
        ),
      ),
    ).toBe(1);
  });

  test("a row without its link is no layer of the render", () => {
    expect(
      countLayers(
        graph(
          [input, layersNode("one", [row("a"), row("b")]), output],
          [link("in", "one", "a"), link("one", "out")],
        ),
      ),
    ).toBe(1);
  });

  test("a layers node off the output's way is no layer of the render", () => {
    expect(
      countLayers(
        graph(
          [
            input,
            layersNode("onway", [row("a")]),
            layersNode("orphan", [row("b")]),
            output,
          ],
          [
            link("in", "onway", "a"),
            link("onway", "out"),
            link("in", "orphan", "b"),
          ],
        ),
      ),
    ).toBe(1);
  });
});
