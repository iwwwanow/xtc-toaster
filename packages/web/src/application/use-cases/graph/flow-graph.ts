import {
  INITIAL_DATA,
  PARAMS,
  parseToastGraph,
  TOAST_GRAPH_VERSION,
  type AnimationExport,
  type GraphEdge,
  type GraphNode,
  type GroupDefinition,
  type NodeId,
  type ToastGraph,
} from "@xtc-toaster/contract";
import type {
  Flow,
  FlowEdge,
  FlowGroup,
  FlowNode,
  FlowPosition,
  MenuNodeType,
} from "../../entities";
import { pixelLinks } from "./link";

// The editor's model ↔ the toast: positions xyflow draws by, the graph the server and the toast file take back
// (decided 02.12 — not a use case, so it stays a shared module of graph/, not contract or entities).

// node types of the left menu: everything with params; input and output are fixed.
// PARAMS — ranges (sliders), INITIAL_DATA — the rest (a select, a color, a matrix)
export const MENU_NODE_TYPES = [...Object.keys(PARAMS), ...Object.keys(INITIAL_DATA)] as MenuNodeType[];
// drag & drop from the menu onto the canvas carries the node type under this mime
export const NODE_TYPE_MIME = "application/x-xtc-node-type";
// ui name of a node type — the menu item and the node's legend: the contract type in words (decided 01.11 —
// one name in web, contract, server and lib; turn3d reads «3d turn»)
export const NODE_LABELS = {
  selectColor: "select color",
  selectVivid: "select vivid",
  selectBright: "select bright",
  channel: "channel",
  fill: "fill",
  tint: "tint",
  colorNoise: "color noise",
  opacity: "opacity",
  blur: "blur",
  move: "move",
  rotate: "rotate",
  scale: "scale",
  skew: "skew",
  turn3d: "3d turn",
  corners: "corners",
  matrix: "matrix",
  layers: "layers",
  animation: "animation",
  delay: "delay",
  value: "value",
  factor: "factor",
} as const satisfies Record<MenuNodeType, string>;

// one phrase «what the node does» — a tooltip on the menu item
export const NODE_HINTS = {
  selectColor: "keeps pixels of one color, the rest goes transparent",
  selectVivid: "keeps vivid (or dull) pixels",
  selectBright: "keeps light (or dark) pixels",
  channel: "keeps one of red / green / blue / alpha",
  fill: "paints the whole picture one color",
  tint: "paints what's visible, keeps transparency",
  colorNoise: "shifts every pixel's color at random",
  opacity: "makes the picture see-through",
  blur: "softens the picture",
  move: "shifts the picture",
  rotate: "turns the picture around its center",
  scale: "makes the picture bigger or smaller",
  skew: "leans the picture",
  turn3d: "turns the picture like a card",
  corners: "drags the four corners",
  matrix: "a raw 3×3 transform, for experts",
  layers: "stacks pictures with blend modes",
  animation: "changes numeric params from frame to frame, one per graph",
  delay: "plays the params wired through it some frames later",
  value: "one number for every param wired into it",
  factor: "one share 0–1 of each wired param's own range",
} as const satisfies Record<MenuNodeType, string>;

// the left menu, a rule between groups; every menu type in exactly one (flow-graph.test.ts)
export const NODE_CATEGORIES = [
  { name: "select", types: ["selectColor", "selectVivid", "selectBright", "channel"] },
  { name: "color", types: ["fill", "tint", "colorNoise", "opacity"] },
  { name: "effect", types: ["blur"] },
  { name: "move", types: ["move", "rotate", "scale", "skew", "turn3d", "corners", "matrix"] },
  { name: "layers", types: ["layers"] },
  { name: "animation", types: ["animation", "delay"] },
  // the params wired into them take a value's number or a factor's share of their range
  { name: "value", types: ["value", "factor"] },
] as const satisfies readonly { name: string; types: readonly MenuNodeType[] }[];
export const isMenuNodeType = (type: string): type is MenuNodeType => (MENU_NODE_TYPES as string[]).includes(type);

const NODE_GAP_X = 400;
const ROW_GAP_Y = 400;

// exactly one input and one output, never deleted — several of each may come later; a group's inside has its group
// input and output the same way
export const isFixed = (type: GraphNode["type"]) =>
  type === "input" || type === "output" || type === "groupInput" || type === "groupOutput";

// a level of the toast: the root's nodes and links, or a group's inside
type Level = Pick<ToastGraph, "nodes" | "edges">;

// positions are not in the toast: the column is the longest path from the input (a group's inside — its group
// input), so a node sits right of everything it pulls; a column stacks its nodes top-down in graph order
const columns = ({ nodes, edges }: Level): Map<NodeId, number> => {
  const next = new Map<NodeId, NodeId[]>();
  for (const { source, target } of pixelLinks(edges)) next.set(source, [...(next.get(source) ?? []), target]);
  const column = new Map<NodeId, number>();
  const input = nodes.find((node) => node.type === "input" || node.type === "groupInput")?.id;
  if (input === undefined) return column;
  // one step deeper per round, the last round that reaches a node wins; bounded — a cycle can't hang it
  column.set(input, 0);
  let frontier = [input];
  for (let depth = 1; frontier.length > 0 && depth < nodes.length; depth++) {
    const reached = new Set<NodeId>();
    for (const id of frontier) for (const target of next.get(id) ?? []) reached.add(target);
    for (const id of reached) column.set(id, depth);
    frontier = [...reached];
  }
  return column;
};

// xyflow has a handle null on a node with one unnamed handle — the contract has no field then
export const toGraphEdge = ({ id, source, sourceHandle, target, targetHandle }: FlowEdge | GraphEdge): GraphEdge => ({
  id,
  source,
  target,
  ...(sourceHandle && { sourceHandle }),
  ...(targetHandle && { targetHandle }),
});

// what the input reaches by columns, the rest in a row below everything. A node takes the row of what it
// pulls when that cell is free — parallel chains (a layers node's rows) run straight, not crossing — else the
// next free row below
// group definitions as the toast keeps them: none — no field
const groupsField = (groups: readonly (FlowGroup | GroupDefinition)[] | undefined) =>
  groups && groups.length > 0
    ? { groups: groups.map(({ id, name, nodes, edges }) => ({ id, name, nodes: nodes.map(toGraphNode), edges: edges.map(toGraphEdge) })) }
    : {};

const toGraphNode = ({ id, type, data }: FlowNode | GraphNode) => ({ id, type, data }) as GraphNode;

// export settings as the toast keeps them: nothing set — no field
const exportField = (settings: AnimationExport | undefined) =>
  settings && Object.keys(settings).length > 0 ? { export: settings } : {};

const layout = (graph: Level): FlowNode[] => {
  const column = columns(graph);
  const sources = new Map<NodeId, NodeId[]>();
  for (const { source, target } of pixelLinks(graph.edges)) sources.set(target, [...(sources.get(target) ?? []), source]);
  const taken = new Map<number, Set<number>>();
  const row = new Map<NodeId, number>();
  const reached = graph.nodes.filter(({ id }) => column.has(id));
  // left to right, so a node's sources are placed before it; sort is stable — graph order within a column
  for (const { id } of reached.toSorted((a, b) => column.get(a.id)! - column.get(b.id)!)) {
    const x = column.get(id)!;
    const cells = taken.get(x) ?? new Set<number>();
    taken.set(x, cells);
    const from = sources.get(id)?.find((source) => row.has(source));
    let y = from === undefined ? 0 : row.get(from)!;
    while (cells.has(y)) y++;
    cells.add(y);
    row.set(id, y);
  }
  const offRow = (Math.max(0, ...row.values()) + 1) * ROW_GAP_Y;
  let off = 0;
  // the animation node is wider than a column — a row of its own, under the unlinked ones; right of the params it
  // animates, so their wires run forward and don't loop back
  const offRowCount = graph.nodes.filter(({ id, type }) => !column.has(id) && type !== "animation").length;
  const animatedColumns = graph.edges.flatMap(({ source, sourceHandle }) => (sourceHandle ? [column.get(source) ?? 0] : []));
  const place = ({ id, type }: GraphNode): FlowPosition => {
    const x = column.get(id);
    if (x !== undefined) return { x: x * NODE_GAP_X, y: row.get(id)! * ROW_GAP_Y };
    if (type === "animation")
      return { x: (Math.max(-1, ...animatedColumns) + 1) * NODE_GAP_X, y: offRow + (offRowCount > 0 ? ROW_GAP_Y : 0) };
    return { x: off++ * NODE_GAP_X, y: offRow };
  };
  return graph.nodes.map((node) => {
    const position = place(node);
    return { ...node, position, ...(isFixed(node.type) && { deletable: false }) } as FlowNode;
  });
};

export const toFlow = (graph: ToastGraph): Flow => ({
  nodes: layout(graph),
  edges: graph.edges.map(toGraphEdge),
  ...(graph.groups && graph.groups.length > 0 && {
    groups: graph.groups.map((group) => ({ ...group, nodes: layout(group), edges: group.edges.map(toGraphEdge) })),
  }),
  ...exportField(graph.export),
});

// strips ui fields (position, selected, measured, …) — server does not depend on xyflow
export const toGraph = (nodes: FlowNode[], edges: FlowEdge[], settings?: AnimationExport, groups?: readonly FlowGroup[]): ToastGraph =>
  parseToastGraph({
    version: TOAST_GRAPH_VERSION,
    nodes: nodes.map(toGraphNode),
    edges: edges.map(toGraphEdge),
    ...groupsField(groups),
    ...exportField(settings),
  });

// The level on screen — the root or a group's inside — put back into the whole toast, so validateGraph judges an edit
// there with everything it touches: an edit at the root with the groups its instances use, one inside a group with
// the root and every instance of it. ROOT — a toast with no groups, the level is all of it
export type Scope = (level: Level) => ToastGraph;
export const ROOT: Scope = ({ nodes, edges }) => ({ version: TOAST_GRAPH_VERSION, nodes, edges });

// the scope of a level in a flow: `group` — the inside of that definition, null — the root
export const scopeOf = (flow: Pick<Flow, "nodes" | "edges" | "groups">, group: string | null): Scope => {
  const others = (flow.groups ?? []).filter(({ id }) => id !== group);
  const root = { nodes: flow.nodes.map(toGraphNode), edges: flow.edges.map(toGraphEdge) };
  const definitions = groupsField(others).groups ?? [];
  const opened = flow.groups?.find(({ id }) => id === group);
  if (!opened) return (level) => ({ version: TOAST_GRAPH_VERSION, ...level, ...groupsField(definitions) });
  const { id, name } = opened;
  return (level) => ({ version: TOAST_GRAPH_VERSION, ...root, groups: [...definitions, { id, name, ...level }] });
};

export const levelOf = (nodes: readonly FlowNode[], edges: readonly (FlowEdge | GraphEdge)[]): Level => ({
  nodes: nodes.map(toGraphNode),
  edges: edges.map(toGraphEdge),
});


