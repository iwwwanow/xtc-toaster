import type { GraphEdge, ToastGraph } from "@xtc-toaster/contract";

// What one render counts towards the server's cap (RENDER_MAX_LAYERS): the rows the server would really draw. The
// server walks back from the output and counts a layers node's links whose row is visible (render-plan.ts) — so a
// layers node off the way, a hidden row and a dangling row are no layers of the render, and the cap must not refuse
// on them either.
export const countLayers = ({ nodes, edges }: ToastGraph): number => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const into = new Map<string, GraphEdge[]>();
  for (const edge of edges)
    into.set(edge.target, [...(into.get(edge.target) ?? []), edge]);

  // the output's ancestry, each node once — the same walk the server plans with; the editor's graph may still loop,
  // so nothing is walked twice
  const seen = new Set<string>();
  const queue = nodes.filter(({ type }) => type === "output").map(({ id }) => id);
  let count = 0;
  for (const id of queue) {
    if (seen.has(id)) continue;
    seen.add(id);
    const node = byId.get(id);
    if (!node) continue;
    const links = into.get(id) ?? [];
    if (node.type === "layers")
      count += links.filter(({ targetHandle }) =>
        node.data.layers.some(
          ({ id: rowId, visible }) => rowId === targetHandle && visible !== false,
        ),
      ).length;
    for (const { source } of links) if (!seen.has(source)) queue.push(source);
  }
  return count;
};
