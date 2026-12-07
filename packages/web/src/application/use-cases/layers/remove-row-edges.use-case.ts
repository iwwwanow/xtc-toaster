import type { FlowEdge } from "../../entities";

// the row's link goes with it; a track's too
export class RemoveRowEdgesUseCase {
  execute(edges: readonly FlowEdge[], nodeId: string, id: string): FlowEdge[] {
    return edges.filter(
      ({ target, targetHandle }) => target !== nodeId || targetHandle !== id,
    );
  }
}
