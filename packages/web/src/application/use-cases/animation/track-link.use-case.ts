import type { FlowEdge } from "../../entities";

// the link into an animation node that drives `trackId`
export class TrackLinkUseCase {
  execute(
    edges: readonly FlowEdge[],
    nodeId: string,
    trackId: string,
  ): FlowEdge | undefined {
    return edges.find(
      ({ target, targetHandle }) =>
        target === nodeId && targetHandle === trackId,
    );
  }
}
