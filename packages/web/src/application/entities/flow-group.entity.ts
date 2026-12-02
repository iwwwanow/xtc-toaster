import type { GroupDefinition } from "@xtc-toaster/contract";
import type { FlowEdge } from "./flow-edge.entity";
import type { FlowNode, FlowNodeOf } from "./flow-node.entity";

// a group's definition as the editor takes its inside — opened, it is the level on screen
export type FlowGroup = Omit<GroupDefinition, "nodes" | "edges"> & {
  nodes: FlowNode[];
  edges: FlowEdge[];
};

// an instance of a group
export const isInstance = (
  node: FlowNode | undefined,
): node is FlowNodeOf<"group"> => node?.type === "group";

// the definition an instance stands for; undefined — the node is no instance
export const groupOf = (
  groups: readonly FlowGroup[],
  node: FlowNode | undefined,
): FlowGroup | undefined =>
  isInstance(node)
    ? groups.find(({ id }) => id === node.data.group)
    : undefined;
