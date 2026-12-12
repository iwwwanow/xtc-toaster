import { isFixed } from "../../entities";
import type { FlowEdge, FlowNode } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import type { IdPort } from "../../ports";
import { linkId } from "../../shared/link.util";

// Alt + drag a node — a copy, like Illustrator (28.10, 10.11): the original stays with its links, the copy goes with
// the pointer, same params, linked only to the other copies of the same drag. xyflow drags the nodes it has, so the
// dragged ones play the copies: copies with new ids are left where they stood and take over every link that goes
// out of the dragged set; a link inside it stays and is cloned between the copies left. Input, output, a group's
// input and output and animation (one per graph) are never copied — dragged along, they just move. A group's
// instance is copied as another instance of the same group. The nodes and edges, or null — nothing to copy
export class LeaveCopiesBehindUseCase {
  constructor(private readonly id: IdPort) {}

  execute(
    nodes: FlowNode[],
    edges: FlowEdge[],
    dragged: readonly string[],
  ): { nodes: FlowNode[]; edges: FlowEdge[] } | null {
    const copied = new Map<string, string>();
    for (const { id, type } of nodes)
      if (dragged.includes(id) && !isFixed(type) && type !== "animation") copied.set(id, this.id.generate());
    if (copied.size === 0) return null;
    const left = nodes.flatMap((node) => {
      const id = copied.get(node.id);
      return id ? [{ ...node, id, data: structuredClone(node.data) } as FlowNode] : [];
    });
    const behind = (id: string) => copied.get(id) ?? id;
    const next = edges.flatMap((edge) => {
      const inside = copied.has(edge.source) && copied.has(edge.target);
      if (!inside && !copied.has(edge.source) && !copied.has(edge.target)) return [edge];
      const link = { ...FlowMapper.toEdge(edge), source: behind(edge.source), target: behind(edge.target) };
      const moved = { ...link, id: linkId(link) };
      return inside ? [edge, moved] : [moved];
    });
    return { nodes: [...nodes, ...left], edges: next };
  }
}
