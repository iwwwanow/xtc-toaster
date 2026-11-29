import type { Edge } from "@xyflow/svelte";
import type { FlowNode } from "../graph";

// The param behind a param output — itself, or through the delays on the way back: its node, name and the frames
// the delays shift it by (contract's paramSources over the flow). Null — a delay row nothing is wired into
export type ParamOf = { node: FlowNode; param: string; shift: number };

// the link into an animation node that drives `trackId`
export const trackLink = (
  edges: readonly Edge[],
  nodeId: string,
  trackId: string,
): Edge | undefined =>
  edges.find(
    ({ target, targetHandle }) => target === nodeId && targetHandle === trackId,
  );

export const paramOf = (
  nodes: readonly FlowNode[],
  edges: readonly Edge[],
  source: string,
  sourceHandle: string | null | undefined,
): ParamOf | null => {
  let shift = 0;
  // bounded: a loop of delays is refused (canConnect), an unchecked one mustn't hang
  for (let step = 0; sourceHandle && step <= nodes.length; step++) {
    const node = nodes.find(({ id }) => id === source);
    if (!node) return null;
    if (node.type !== "delay") return { node, param: sourceHandle, shift };
    shift += node.data.frames;
    const row = sourceHandle;
    const link = edges.find(
      ({ target, targetHandle }) => target === node.id && targetHandle === row,
    );
    if (!link) return null;
    ({ source, sourceHandle } = link);
  }
  return null;
};

// TODO: is it track-domain (or contract) repository method?
// the param a track drives, through any delays
export const trackParam = (
  nodes: readonly FlowNode[],
  edges: readonly Edge[],
  nodeId: string,
  trackId: string,
): ParamOf | null => {
  const link = trackLink(edges, nodeId, trackId);
  return link ? paramOf(nodes, edges, link.source, link.sourceHandle) : null;
};
