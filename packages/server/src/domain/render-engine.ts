// TODO: оркестрация - не должно ли это быть в application?

import type {
  GraphEdge,
  GraphNode,
  LayersNode,
  NodeId,
} from "@xtc-toaster/contract";
import { GraphError } from "./graph-error";
import type { ImageSize, Pixels } from "./image";
import type { RenderOps } from "./render-ops";
import type { RenderPlan } from "./render-plan";

// what flows along an edge: pixels + the chain's opacity, baked into the layer at a layers node / the output
type Flow = { data: Pixels; opacity: number };

// Evaluation pulled from the output, each node once per render. A node pulled by several links
// hands every link but the last a copy and the last its own buffer — some ops write in place,
// so consumers never share a buffer.
export const renderPixels = (
  plan: RenderPlan,
  input: { data: Pixels } & ImageSize,
  ops: RenderOps,
): { data: Pixels } & ImageSize => {
  const { width, height } = input;
  const { byId, into, pulls } = plan;
  const size = { width, height };

  const results = new Map<NodeId, Flow>();
  const pull = (id: NodeId): Flow => {
    if (!results.has(id)) results.set(id, evaluate(byId.get(id)!));
    const flow = results.get(id)!;
    const left = pulls.get(id)! - 1;
    pulls.set(id, left);
    if (left > 0)
      return { data: new Uint8ClampedArray(flow.data), opacity: flow.opacity };
    results.delete(id);
    return flow;
  };

  // linked shown rows bottom → top; the bottom row's blend mode has nothing under it
  const compose = (
    { data: { layers } }: LayersNode,
    links: GraphEdge[],
  ): Flow => {
    const rows = [...layers].reverse().flatMap(({ id, blendMode, visible }) => {
      const link = links.find(({ targetHandle }) => targetHandle === id);
      if (!link || visible === false) return [];
      const flow = pull(link.source);
      return [{ data: flow.data, opacity: flow.opacity, blendMode }];
    });
    return { data: ops.compose(rows, size), opacity: 1 };
  };

  // planGraph checked every node on the way has its links
  const evaluate = (node: GraphNode): Flow => {
    if (node.type === "input") return { data: input.data, opacity: 1 };
    const links = into.get(node.id)!;
    if (node.type === "layers") return compose(node, links);

    const flow = pull(links[0]!.source);
    // the animation node, a delay, a value and a factor are never on the way (no pixel links out of them), this only
    // narrows the type — what a value or a factor gives is already in the params (graphAtFrame)
    // (group nodes never reach here either — expanded above)
    if (node.type === "opacity")
      return { data: flow.data, opacity: flow.opacity * node.data.opacity };
    if (
      node.type === "output" ||
      node.type === "animation" ||
      node.type === "delay" ||
      node.type === "value" ||
      node.type === "factor" ||
      node.type === "group" ||
      node.type === "groupInput" ||
      node.type === "groupOutput"
    )
      return flow;
    try {
      return { data: ops.apply(node, flow.data, size), opacity: flow.opacity };
    } catch (error) {
      // lib throws plain errors (a singular matrix of a degenerate perspective / homography) — point them at the node
      throw error instanceof GraphError
        ? error
        : new GraphError("error.render_failed", { nodeId: node.id });
    }
  };

  const { data: result, opacity } = evaluate(byId.get(plan.outputId)!);
  return {
    data: ops.compose([{ data: result, opacity, blendMode: "normal" }], size),
    width,
    height,
  };
};
