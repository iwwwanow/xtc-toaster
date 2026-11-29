import type { Edge } from "@xyflow/svelte";
import type { FlowGroup, FlowNode } from "../graph";
import { nodeLabel, ownParamValue, paramName, shiftLabel } from "../groups";
import { trackParam, type ParamOf } from "./track-param";

// How a param and the track driving it read in the editor: `move.x`, a group's instance by its group's name.

// `move.x`; a shift shows after it — `move.x +3`; a group's instance by its group's name and what the param
// exposes — `group 1.rotate.angle`
// TODO: is it track domain entity? value-object?
export const paramLabel = (
  { node, param, shift }: ParamOf,
  groups: readonly FlowGroup[] = [],
): string =>
  `${nodeLabel(node, groups)}.${paramName(groups, node, param)}${shiftLabel(shift)}`;

// the value a param has in the node's own data; an instance's exposed one — its own, else the inner node's
export const paramValue = (
  nodes: readonly FlowNode[],
  nodeId: string,
  param: string,
  groups: readonly FlowGroup[] = [],
): number | null =>
  ownParamValue(
    groups,
    nodes.find(({ id }) => id === nodeId),
    param,
  );

// the param's name from the link (`move.x`, through a delay `move.x +3`), no link — from the id (`track 3`)
export const trackName = (
  nodes: readonly FlowNode[],
  edges: readonly Edge[],
  nodeId: string,
  trackId: string,
  groups: readonly FlowGroup[] = [],
): string => {
  const param = trackParam(nodes, edges, nodeId, trackId);
  return param ? paramLabel(param, groups) : trackId.replaceAll("-", " ");
};
