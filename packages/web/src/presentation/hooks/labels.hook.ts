import type { Edge } from "@xyflow/svelte";
import {
  nodeLabel,
  paramName,
  ParamOfUseCase,
  shiftLabel,
  type FlowGroup,
  type FlowNode,
  type ParamOf,
} from "../../application";

// How a param and the track driving it read in the editor: `move.x`, a group's instance by its group's name.

const paramOf = new ParamOfUseCase();

// `move.x`; a shift shows after it — `move.x +3`; a group's instance by its group's name and what the param
// exposes — `group 1.rotate.angle`
// TODO: is it track domain entity? value-object?
export const paramLabel = (
  { node, param, shift }: ParamOf,
  groups: readonly FlowGroup[] = [],
): string =>
  `${nodeLabel(node, groups)}.${paramName(groups, node, param)}${shiftLabel(shift)}`;

// a track's row, named by its group: the param without its node — `x`, through a delay `x +3`
export const paramRowLabel = (
  { node, param, shift }: ParamOf,
  groups: readonly FlowGroup[] = [],
): string => `${paramName(groups, node, param)}${shiftLabel(shift)}`;

// what goes through a delay's row: the param wired into it (`move.x`, behind another delay `move.x +2`); free — a hint
export const delayRowLabel = (
  nodes: readonly FlowNode[],
  edges: readonly Edge[],
  nodeId: string,
  rowId: string,
  groups: readonly FlowGroup[] = [],
): string => {
  const link = edges.find(
    ({ target, targetHandle }) => target === nodeId && targetHandle === rowId,
  );
  const param = link && paramOf.execute(nodes, edges, link.source, link.sourceHandle);
  return param ? paramLabel(param, groups) : "wire a param here";
};
