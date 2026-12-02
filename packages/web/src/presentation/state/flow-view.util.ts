import type { Node } from "@xyflow/svelte";
import type { GraphNode } from "@xtc-toaster/contract";

// The node xyflow draws: the editor's FlowNode in xyflow's terms — its ui fields (selected, measured, deletable, …)
// and its type parameter. The contract data is the same object, so a component's `data` stays the contract data.
export type ViewNodeOf<T extends GraphNode["type"]> = Node<
  Extract<GraphNode, { type: T }>["data"],
  T
>;
