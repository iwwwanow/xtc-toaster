import type { GraphNode, NodeId } from "@xtc-toaster/contract";
import type { FlowNode, FlowPosition, Level } from "../entities";
import { pixelLinks } from "./link.util";

// Where a toast's nodes stand when it opens: positions are not in the toast, so the layout is computed from the
// graph. A level — the root or a group's inside — is laid out on its own.

const NODE_GAP_X = 400;
const ROW_GAP_Y = 400;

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

// what the input reaches by columns, the rest in a row below everything. A node takes the row of what it
// pulls when that cell is free — parallel chains (a layers node's rows) run straight, not crossing — else the
// next free row below
export const layout = (graph: Level): FlowNode[] => {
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
    return { ...node, position } as FlowNode;
  });
};
