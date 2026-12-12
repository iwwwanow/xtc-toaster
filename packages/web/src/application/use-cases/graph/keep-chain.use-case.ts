import type { FlowEdge, FlowNode, Link } from "../../entities";
import { CanConnectUseCase } from "./can-connect.use-case";
import { FlowMapper } from "../../mappers/flow.mapper";
import { ScopeMapper } from "../../mappers/scope.mapper";
import type { Scope } from "../../mappers/scope.mapper";
import { pixelLinks } from "../../shared/link.util";
import { WithLinkUseCase } from "./with-link.use-case";

// Deleting a node linked on both sides keeps the chain, like blender's delete with reconnect (10.11): A → node → B
// becomes A → B, the node's pixel source into everything its output fed (a fan-out — into each). A node with no
// single pixel input (input; layers with several rows linked) leaves nothing; deleted together, A → n1 → n2 → B —
// A → B. Param links go with the node. Each new link passes canConnect, a refused one is left out.
// `edges` — what is left after the delete; `removed` — the deleted nodes' ids and edges. The edges with the chain kept
export class KeepChainUseCase {
  private readonly canConnect = new CanConnectUseCase();
  private readonly withLink = new WithLinkUseCase();

  execute(
    nodes: FlowNode[],
    edges: FlowEdge[],
    removed: { nodes: readonly string[]; edges: readonly FlowEdge[] },
    scope: Scope = ScopeMapper.root,
  ): FlowEdge[] {
    const gone = new Set(removed.nodes);
    const pixel = pixelLinks(removed.edges.map(FlowMapper.toEdge));
    const upstream = (id: string, seen = new Set<string>()): string | null => {
      const into = pixel.filter(({ target }) => target === id);
      if (into.length !== 1 || seen.has(id)) return null;
      const { source } = into[0]!;
      return gone.has(source) ? upstream(source, seen.add(id)) : source;
    };
    let next = edges;
    for (const { source, target, targetHandle } of pixel) {
      if (!gone.has(source) || gone.has(target)) continue;
      const from = upstream(source);
      if (from === null) continue;
      const link: Link = { source: from, target, ...(targetHandle && { targetHandle }) };
      if (this.canConnect.execute(nodes, next, link, scope)) next = this.withLink.execute(next, link);
    }
    return next;
  }
}
