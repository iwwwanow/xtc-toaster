import type { GraphNode } from "@xtc-toaster/contract";

// The editor's own model — no xyflow types here (application imports only @xtc-toaster/contract): a node is what a
// toast file keeps plus where it stands on the canvas. Everything xyflow wants besides (selected, measured,
// deletable, …) is presentation's: the store keeps the selection, xyflow the sizes
// (presentation/state/flow-view.util.ts).

export type FlowPosition = { x: number; y: number };

// a node per contract node type — data stays exactly the contract data
export type FlowNodeOf<T extends GraphNode["type"]> = {
  id: string;
  type: T;
  position: FlowPosition;
  data: Extract<GraphNode, { type: T }>["data"];
};
export type FlowNode = { [T in GraphNode["type"]]: FlowNodeOf<T> }[GraphNode["type"]];

// a level's ends: exactly one of each, never deleted — the root's input and output, a group's own pair. Several of
// each may come later
export const isFixed = (type: GraphNode["type"]) =>
  type === "input" || type === "output" || type === "groupInput" || type === "groupOutput";
