import type { Edge } from "@xyflow/svelte";

// the link into an animation node that drives `trackId`
export class TrackLinkUseCase {
  execute(
    edges: readonly Edge[],
    nodeId: string,
    trackId: string,
  ): Edge | undefined {
    return edges.find(
      ({ target, targetHandle }) =>
        target === nodeId && targetHandle === trackId,
    );
  }
}
