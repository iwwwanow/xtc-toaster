import type { FlowEdge } from "../entities";

// the link into an animation node that drives `trackId`
export const trackLink = (
  edges: readonly FlowEdge[],
  nodeId: string,
  trackId: string,
): FlowEdge | undefined =>
  edges.find(
    ({ target, targetHandle }) =>
      target === nodeId && targetHandle === trackId,
  );
