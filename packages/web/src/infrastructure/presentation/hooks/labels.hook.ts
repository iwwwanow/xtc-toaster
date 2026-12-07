import type { Edge } from "@xyflow/svelte";
import {
  ExposedParamsUseCase,
  groupOf,
  isInstance,
  ParamOfUseCase,
  type Exposed,
  type FlowGroup,
  type FlowNode,
  type MenuNodeType,
  type ParamOf,
} from "../../../application";
import { t } from "../../localization";

// How a node and the params on it read in the editor: `move.x`, a group's instance by its group's name.

// ui name of a node type — the menu item and the node's legend: the contract type in words (decided 01.11 —
// one name in web, contract, server and lib; turn3d reads «3d turn»)
export const NODE_LABELS = {
  selectColor: t("node.selectColor"),
  selectVivid: t("node.selectVivid"),
  selectBright: t("node.selectBright"),
  channel: t("node.channel"),
  fill: t("node.fill"),
  tint: t("node.tint"),
  colorNoise: t("node.colorNoise"),
  opacity: t("node.opacity"),
  blur: t("node.blur"),
  move: t("node.move"),
  rotate: t("node.rotate"),
  scale: t("node.scale"),
  skew: t("node.skew"),
  turn3d: t("node.turn3d"),
  corners: t("node.corners"),
  matrix: t("node.matrix"),
  layers: t("node.layers"),
  animation: t("node.animation"),
  delay: t("node.delay"),
  value: t("node.value"),
  factor: t("node.factor"),
} as const satisfies Record<MenuNodeType, string>;

const exposedParams = new ExposedParamsUseCase();
const paramOf = new ParamOfUseCase();

// the ui name of a node: a group's instance by its group's name, the rest by type (NODE_LABELS)
export const nodeLabel = (
  node: FlowNode,
  groups: readonly FlowGroup[] = [],
): string => {
  if (isInstance(node))
    return groups.find(({ id }) => id === node.data.group)?.name ?? t("label.group");
  return (
    NODE_LABELS[node.type as MenuNodeType] ??
    node.type.replace(
      /^group(I|O)/,
      (_, c: string) => `group ${c.toLowerCase()}`,
    )
  );
};

export const shiftLabel = (shift: number) =>
  shift === 0 ? "" : ` ${shift > 0 ? "+" : "−"}${Math.abs(shift)}`;

// an exposed param's field name: the node behind it and what it exposes — `blur.radius`; through a delay `move.x +2`,
// through an inner instance `group 1.rotate.angle`
export const exposedParamLabel = (
  param: Exposed,
  groups: readonly FlowGroup[] = [],
  nodes: readonly FlowNode[] = [],
): string => {
  const node = nodes.find(({ id }) => id === param.behind.node);
  return node
    ? `${nodeLabel(node, groups)}.${paramName(groups, node, param.behind.param)}${shiftLabel(param.behind.shift)}`
    : param.id;
};

// a param's name on its node — an instance's exposed one by what it exposes (`rotate.angle`), not its row id
export const paramName = (
  groups: readonly FlowGroup[],
  node: FlowNode,
  param: string,
): string => {
  if (!isInstance(node)) return param;
  const group = groupOf(groups, node);
  const exposed = group
    ? exposedParams
        .execute(groups, group)
        .find(({ id }) => id === param)
    : undefined;
  return exposed && group
    ? exposedParamLabel(exposed, groups, group.nodes)
    : param;
};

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
  return param ? paramLabel(param, groups) : t("label.freeRow");
};
