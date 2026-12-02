import type { AnimationExport } from "@xtc-toaster/contract";
import type { FlowEdge } from "./flow-edge.entity";
import type { FlowGroup } from "./flow-group.entity";
import type { FlowNode } from "./flow-node.entity";

// the editor's whole state that a toast holds: the graph as the editor takes it, the group definitions, the export
// settings beside it
export type Flow = {
  nodes: FlowNode[];
  edges: FlowEdge[];
  groups?: FlowGroup[];
  export?: AnimationExport;
};
