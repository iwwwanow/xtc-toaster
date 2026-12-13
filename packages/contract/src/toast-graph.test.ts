import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "./constants";
import type { GraphEdge, GraphNode } from "./graph";
import { graphIssueFromZod, parseToastGraph } from "./toast-graph";

const input: GraphNode = { id: "in", type: "input", data: { imageId: null } };
const colorNoise: GraphNode = { id: "nz", type: "colorNoise", data: { deviationCoefficient: 0.5 } };
const output: GraphNode = { id: "out", type: "output", data: {} };
const edge = (source: string, target: string): GraphEdge => ({ id: `${source}-${target}`, source, target });
const graph = (nodes: GraphNode[], edges: GraphEdge[]) => ({ version: TOAST_GRAPH_VERSION, nodes, edges });

const issueOf = (data: unknown) => {
  try {
    parseToastGraph(data);
  } catch (error) {
    return graphIssueFromZod(error);
  }
  throw new Error("expected the parse to fail");
};

describe("parseToastGraph, the link rules in the schema", () => {
  test("a sound graph parses", () => {
    expect<unknown>(parseToastGraph(graph([input, colorNoise, output], [edge("in", "nz"), edge("nz", "out")]))).toEqual(
      graph([input, colorNoise, output], [edge("in", "nz"), edge("nz", "out")]),
    );
  });

  test("a cycle is refused, the key and the node reach the issue", () => {
    const nz2: GraphNode = { ...colorNoise, id: "nz2" };
    const cycle = graph([input, colorNoise, nz2, output], [edge("nz", "nz2"), edge("nz2", "nz"), edge("nz2", "out")]);
    expect(issueOf(cycle)).toMatchObject({ key: "error.graph_loop", nodeId: "nz" });
  });

  test("a duplicate node id is refused", () => {
    expect(issueOf(graph([input, { ...colorNoise, id: "in" }, output], []))).toMatchObject({
      key: "error.duplicate_node",
      nodeId: "in",
    });
  });

  test("a second input is refused with the one-input key", () => {
    expect(issueOf(graph([input, { ...input, id: "in2" }, output], []))).toMatchObject({ key: "error.one_input_output" });
  });

  test("the ZodError points at the node, its key in the issue path", () => {
    const cycle = graph([input, colorNoise, output], [edge("nz", "out"), edge("nz", "nz")]);
    try {
      parseToastGraph(cycle);
    } catch (error) {
      const [first] = (error as { issues: Array<{ path: (string | number)[] }> }).issues;
      expect(first!.path).toEqual(["nodes", 1]);
    }
  });

  test("a shape error carries no graph issue — the ui falls back to its generic text", () => {
    expect(graphIssueFromZod(new SyntaxError("{"))).toBeNull();
    expect(issueOf({ ...graph([input, output], []), version: 2 })).toBeNull();
  });
});
