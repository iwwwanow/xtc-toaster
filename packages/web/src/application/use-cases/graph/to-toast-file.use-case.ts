import type { AnimationExport } from "@xtc-toaster/contract";
import type { FlowEdge, FlowGroup, FlowNode } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";

// The toast file: the graph only, imageId: null — a toast is a preset, not a picture.
// whether to save the picture too is open — docs/backlog/2026-10-13_toast-export-with-image.md
export class ToToastFileUseCase {
  execute(
    nodes: FlowNode[],
    edges: FlowEdge[],
    settings?: AnimationExport,
    groups?: readonly FlowGroup[],
  ): string {
    const graph = FlowMapper.toGraph(nodes, edges, settings, groups);
    const withoutImage = graph.nodes.map((node) => (node.type === "input" ? { ...node, data: { imageId: null } } : node));
    return `${JSON.stringify({ ...graph, nodes: withoutImage }, null, 2)}\n`;
  }
}
