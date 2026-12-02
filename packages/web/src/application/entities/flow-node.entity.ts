import type { GraphNode } from "@xtc-toaster/contract";

// The editor's own model — no xyflow types here (application imports only @xtc-toaster/contract).
//
// TODO(stage 5): the aggregate drops the ui fields below (selected / measured / dragging / deletable / width …):
// the repository stops holding them, the selection moves into the store, the sizes stay in xyflow. Until then they
// ride on the node exactly as xyflow writes them, so the components' NodeProps accept it.

export type FlowPosition = { x: number; y: number };

// a node per contract node type — data stays exactly the contract data
export type FlowNodeOf<T extends GraphNode["type"]> = {
  id: string;
  type: T;
  position: FlowPosition;
  data: Extract<GraphNode, { type: T }>["data"];
  hidden?: boolean;
  selected?: boolean;
  dragging?: boolean;
  draggable?: boolean;
  selectable?: boolean;
  connectable?: boolean;
  deletable?: boolean;
  dragHandle?: string;
  width?: number;
  height?: number;
  initialWidth?: number;
  initialHeight?: number;
  parentId?: string;
  zIndex?: number;
  measured?: { width?: number; height?: number };
};
export type FlowNode = { [T in GraphNode["type"]]: FlowNodeOf<T> }[GraphNode["type"]];
