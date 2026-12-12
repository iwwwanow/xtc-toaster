import type { FlowEdge, FlowNode, Link } from "../../entities";
import { CanConnectUseCase } from "./can-connect.use-case";
import { ScopeMapper } from "../../mappers/scope.mapper";
import type { Scope } from "../../mappers/scope.mapper";

// A pixel wire let go over a node's frame, not on a handle, goes into the node's input (30.10, done 10.11): no aiming
// at the handle. A layers node takes it into the row under the pointer — a taken one is replaced, like a drop on its
// handle — or, over the frame but no row, into its top free row; all rows taken — nothing, a row to replace is aimed
// at. No pixel input — input, group input, animation, delay, value, factor — nothing. `keep` — the link whose end is
// being moved there, it doesn't count as taking a row. The link, or null — the same rules as a drawn link (canConnect)
export class LinkOntoNodeUseCase {
  private readonly canConnect = new CanConnectUseCase();

  execute(
    nodes: FlowNode[],
    edges: FlowEdge[],
    source: string,
    nodeId: string,
    row: string | null,
    keep?: string,
    scope: Scope = ScopeMapper.root,
  ): Link | null {
    const node = nodes.find(({ id }) => id === nodeId);
    if (!node || nodeId === source || node.type === "input" || node.type === "groupInput" || node.type === "animation" || node.type === "delay")
      return null;
    const others = edges.filter(({ id }) => id !== keep);
    let targetHandle: string | undefined;
    if (node.type === "layers") {
      const taken = new Set(others.filter(({ target }) => target === nodeId).map((edge) => edge.targetHandle));
      targetHandle =
        row === null ? node.data.layers.find(({ id }) => !taken.has(id))?.id : node.data.layers.find(({ id }) => id === row)?.id;
      if (targetHandle === undefined) return null;
    }
    const link: Link = { source, target: nodeId, ...(targetHandle && { targetHandle }) };
    return this.canConnect.execute(nodes, others, link, scope) ? link : null;
  }
}
