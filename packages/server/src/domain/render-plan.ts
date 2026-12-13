// TODO: не перегрузка ли для domain?

import type {
  GraphEdge,
  GraphNode,
  LayersNode,
  NodeId,
  ToastGraph,
} from "@xtc-toaster/contract";
import { GraphError } from "./graph-error";

// What the walk from the output leaves to evaluate: the nodes on the way, their links, and how many links pull each
// node's result. Nodes off the way are not in `pulls` and never evaluated.
export type RenderPlan = {
  byId: Map<NodeId, GraphNode>;
  into: Map<NodeId, GraphEdge[]>;
  pulls: Map<NodeId, number>;
  inputId: NodeId;
  outputId: NodeId;
};

// a hidden layers row is skipped like an unlinked one: its chain isn't evaluated, its layer isn't counted
const shownLinks = ({ data: { layers } }: LayersNode, links: GraphEdge[]) =>
  links.filter(
    ({ targetHandle }) =>
      layers.find(({ id }) => id === targetHandle)?.visible !== false,
  );

// The output's ancestry, walked back from it like blender: how many links pull each node's
// result. Nodes off it (unlinked, dead-end forks) are ignored. Fails before any pixel work: a
// node on the way without its link, a layers node without a linked row, too many layers.
const ancestry = (
  byId: Map<NodeId, GraphNode>,
  into: Map<NodeId, GraphEdge[]>,
  outputId: NodeId,
  maxLayers: number,
) => {
  const pulls = new Map<NodeId, number>();
  const queue = [outputId];
  let layers = 0;
  for (const id of queue) {
    const node = byId.get(id)!;
    const linked = into.get(id) ?? [];
    const links = node.type === "layers" ? shownLinks(node, linked) : linked;
    if (node.type === "layers") {
      if (linked.length === 0)
        throw new GraphError("error.link_layer", { nodeId: id });
      if (links.length === 0)
        throw new GraphError("error.show_layer", { nodeId: id });
      // over all layers nodes of the render — a per-node cap is bypassed by nesting
      layers += links.length;
      if (layers > maxLayers)
        throw new GraphError("error.layer_limit", {
          params: { max: maxLayers },
          nodeId: id,
        });
    } else if (node.type !== "input" && links.length === 0)
      throw new GraphError("error.no_path", { nodeId: id });

    for (const { source } of links) {
      if (!pulls.has(source)) queue.push(source);
      pulls.set(source, (pulls.get(source) ?? 0) + 1);
    }
  }
  return pulls;
};

// `graph` — already expanded (expandGroups): the engine walks instances as their insides
export const planGraph = (graph: ToastGraph, maxLayers: number): RenderPlan => {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const into = new Map<NodeId, GraphEdge[]>();
  for (const edge of graph.edges)
    into.set(edge.target, [...(into.get(edge.target) ?? []), edge]);
  // validateGraph: exactly one of each
  const input = graph.nodes.find((node) => node.type === "input")!;
  const output = graph.nodes.find((node) => node.type === "output")!;

  const pulls = ancestry(byId, into, output.id, maxLayers);
  return { byId, into, pulls, inputId: input.id, outputId: output.id };
};
