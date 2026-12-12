import { levelIn, withLevel } from "../../entities";
import type { FlowEdge } from "../../entities";
import type { EditorRepository } from "../../repositories";
import { ScopeMapper } from "../../mappers/scope.mapper";
import { KeepChainUseCase } from "./keep-chain.use-case";

// Deletions xyflow made: the nodes go with their links, their sources linked on to what they fed (keepChain) — A → node
// → B becomes A → B; the links alone — they just go. One write of the level
export class DeleteNodesUseCase {
  private readonly keepChain = new KeepChainUseCase();

  constructor(private readonly repository: EditorRepository) {}

  execute(
    level: string | null,
    { nodes: removed, edges: gone }: {
      nodes: readonly string[];
      edges: readonly FlowEdge[];
    },
  ): void {
    const flow = this.repository.flow;
    const { nodes, edges } = levelIn(flow, level);
    if (removed.length === 0) {
      const ids = new Set(gone.map(({ id }) => id));
      this.repository.write(
        withLevel(
          flow,
          level,
          nodes,
          edges.filter(({ id }) => !ids.has(id)),
        ),
      );
      return;
    }
    const ids = new Set(removed);
    const left = nodes.filter(({ id }) => !ids.has(id));
    const kept = edges.filter(
      ({ source, target }) => !ids.has(source) && !ids.has(target),
    );
    this.repository.write(
      withLevel(
        flow,
        level,
        left,
        this.keepChain.execute(
          left,
          kept,
          { nodes: removed, edges: gone },
          ScopeMapper.of(flow, level),
        ),
      ),
    );
  }
}
