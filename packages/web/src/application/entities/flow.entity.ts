import type { AnimationExport, ToastGraph } from "@xtc-toaster/contract";
import type { FlowEdge } from "./flow-edge.entity";
import type { FlowGroup } from "./flow-group.entity";
import type { FlowNode } from "./flow-node.entity";

// a level of the toast — the root's nodes and links, or a group's inside, before the editor adds positions; what the
// layout and the validation scope take
export type Level = Pick<ToastGraph, "nodes" | "edges">;

// the editor's whole state that a toast holds: the graph as the editor takes it, the group definitions, the export
// settings beside it
export type Flow = {
  nodes: FlowNode[];
  edges: FlowEdge[];
  groups?: FlowGroup[];
  export?: AnimationExport;
};

// the whole flow with its groups — what an edit of one level reads and writes back
export type FlowRoot = Omit<Flow, "groups"> & { groups: FlowGroup[] };

// the level's nodes and edges — the root (`level` null) or a group's inside
export const levelIn = (
  { nodes, edges, groups }: FlowRoot,
  level: string | null,
): Pick<Flow, "nodes" | "edges"> => {
  const open =
    level === null ? undefined : groups.find(({ id }) => id === level);
  return open ? { nodes: open.nodes, edges: open.edges } : { nodes, edges };
};

// the same flow with the level's nodes and edges written back; `groups` — the new definitions, by default the same
export const withLevel = (
  root: FlowRoot,
  level: string | null,
  nodes: FlowNode[],
  edges: FlowEdge[],
  groups = root.groups,
): FlowRoot =>
  level === null
    ? { ...root, nodes, edges, groups }
    : {
        ...root,
        groups: groups.map((group) =>
          group.id === level ? { ...group, nodes, edges } : group,
        ),
      };
