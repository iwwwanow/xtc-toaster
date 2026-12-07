import { describe, expect, test } from "bun:test";
import type { FlowEdge, FlowNode } from "../../../application";
import { FlowView } from "./flow-view.util";

// in → value; the id `v` stands at the root and, under another level, inside a group
const nodes: FlowNode[] = [
  { id: "in", type: "input", position: { x: 0, y: 0 }, data: { imageId: null } },
  { id: "v", type: "value", position: { x: 200, y: 0 }, data: { value: 1 } },
];
const edges: FlowEdge[] = [{ id: "in-v", source: "in", target: "v" }];
const none = { nodes: [], edges: [] };

describe("FlowView", () => {
  test("xyflow's fields come from the store, not the model", () => {
    const view = new FlowView().view(null, nodes, edges, {
      nodes: ["v"],
      edges: ["in-v"],
    });
    expect(view.nodes.map(({ id, selected }) => [id, selected])).toEqual([
      ["in", undefined],
      ["v", true],
    ]);
    expect(view.nodes.map(({ id, deletable }) => [id, deletable])).toEqual([
      ["in", false],
      ["v", undefined],
    ]);
    expect(view.edges[0]).toMatchObject({ id: "in-v", selected: true });
  });

  test("a node keeps its object while it stands unchanged — a selection click rebuilds only the clicked one", () => {
    const flowView = new FlowView();
    const first = flowView.view(null, nodes, edges, none);
    const second = flowView.view(null, nodes, edges, { nodes: ["v"], edges: [] });
    expect(second.nodes[0]).toBe(first.nodes[0]);
    expect(second.nodes[1]).not.toBe(first.nodes[1]);
    expect(second.nodes[1]).toMatchObject({ id: "v", selected: true });
  });

  test("the cache is per level — the same id inside a group is another node", () => {
    const flowView = new FlowView();
    const root = flowView.view(null, nodes, edges, none);
    const inside = flowView.view("g1", nodes, edges, none);
    expect(inside.nodes[1]).not.toBe(root.nodes[1]);
  });
});
