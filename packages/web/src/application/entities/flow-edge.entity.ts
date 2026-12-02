// a drawn link: the handles are a node's inputs / outputs, a layers row, a track, a delay's row
export type FlowEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  selected?: boolean;
};

// a drawn link in flight — xyflow's connection or an edge being moved on
export type Link = Pick<
  FlowEdge,
  "source" | "sourceHandle" | "target" | "targetHandle"
>;
