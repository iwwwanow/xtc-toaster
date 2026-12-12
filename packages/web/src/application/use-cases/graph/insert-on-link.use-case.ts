import { validateGraph } from "@xtc-toaster/contract";
import { isFixed } from "../../entities";
import type { FlowEdge, FlowNode, Link } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import { ScopeMapper } from "../../mappers/scope.mapper";
import type { Scope } from "../../mappers/scope.mapper";
import { linkId } from "../../shared/link.util";

// A node dropped onto a link A → B goes into it: A → node → B, like blender's auto-attach (28.10). Onto a pixel link —
// a node with no pixel link yet and with a pixel input and output — not input / output, not animation / delay (params
// only); a layers node takes the link into its top row. Onto a param link (18.11) — a delay, through its first free
// row: the param goes on `frames` later; a value with no links yet (19.11): the param takes the value's number, and
// what drove the param (a track, a delay, another value) drives the value. The new graph passes validateGraph like
// any drawn link.
// The edges with the node in the link, or null — it doesn't go there
export class InsertOnLinkUseCase {
  execute(nodes: FlowNode[], edges: FlowEdge[], nodeId: string, edgeId: string, scope: Scope = ScopeMapper.root): FlowEdge[] | null {
    const node = nodes.find(({ id }) => id === nodeId);
    const link = edges.find(({ id }) => id === edgeId);
    if (!node || !link || link.source === nodeId || link.target === nodeId) return null;
    const between = !link.sourceHandle
      ? this.throughPixels(node, edges, link)
      : node.type === "value"
        ? this.throughValue(node, edges, link)
        : this.throughDelay(node, edges, link);
    if (!between) return null;
    const next = [...edges.filter(({ id }) => id !== edgeId), ...between.map((part) => ({ id: linkId(part), ...part }))];
    return validateGraph(scope(FlowMapper.toLevel(nodes, next))) ? null : next;
  }

  // a pixel link → into the node's input (a layers node's top row), out of its output
  private throughPixels(node: FlowNode, edges: FlowEdge[], link: FlowEdge): [Link, Link] | null {
    if (isFixed(node.type) || node.type === "animation" || node.type === "delay") return null;
    if (edges.some(({ source, sourceHandle, target }) => (source === node.id && !sourceHandle) || target === node.id)) return null;
    const into = node.type === "layers" ? node.data.layers[0]?.id : undefined;
    if (node.type === "layers" && into === undefined) return null;
    return [
      { source: link.source, target: node.id, ...(into && { targetHandle: into }) },
      { source: node.id, target: link.target, ...(link.targetHandle && { targetHandle: link.targetHandle }) },
    ];
  }

  // a param link → into a delay's first row linked on neither side, out of the same row
  private throughDelay(node: FlowNode, edges: FlowEdge[], link: FlowEdge): [Link, Link] | null {
    if (node.type !== "delay") return null;
    const linked = (row: string) =>
      edges.some((edge) => (edge.target === node.id && edge.targetHandle === row) || (edge.source === node.id && edge.sourceHandle === row));
    const row = node.data.rows.find(({ id }) => !linked(id))?.id;
    if (row === undefined) return null;
    return [
      { source: link.source, sourceHandle: link.sourceHandle, target: node.id, targetHandle: row },
      { source: node.id, sourceHandle: row, target: link.target, ...(link.targetHandle && { targetHandle: link.targetHandle }) },
    ];
  }

  // a param link → into a value's one input, out of its own param; a value already linked either way stays out
  private throughValue(node: FlowNode, edges: FlowEdge[], link: FlowEdge): [Link, Link] | null {
    if (edges.some(({ source, target }) => source === node.id || target === node.id)) return null;
    return [
      { source: link.source, sourceHandle: link.sourceHandle, target: node.id },
      { source: node.id, sourceHandle: "value", target: link.target, ...(link.targetHandle && { targetHandle: link.targetHandle }) },
    ];
  }
}
