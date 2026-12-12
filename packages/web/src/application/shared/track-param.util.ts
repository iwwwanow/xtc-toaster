import type { FlowEdge, FlowNode } from "../entities";
import { paramOf } from "./param-of.util";
import type { ParamOf } from "./param-of.util";
import { trackLink } from "./track-link.util";

// the param a track drives, through any delays
export const trackParam = (
  nodes: readonly FlowNode[],
  edges: readonly FlowEdge[],
  nodeId: string,
  trackId: string,
): ParamOf | null => {
  const link = trackLink(edges, nodeId, trackId);
  return link
    ? paramOf(nodes, edges, link.source, link.sourceHandle)
    : null;
};
