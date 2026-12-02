import type { GroupDefinition } from "@xtc-toaster/contract";
import type { FlowEdge } from "./flow-edge.entity";
import type { FlowNode } from "./flow-node.entity";

// a group's definition as the editor takes its inside — opened, it is the level on screen
export type FlowGroup = Omit<GroupDefinition, "nodes" | "edges"> & {
  nodes: FlowNode[];
  edges: FlowEdge[];
};
