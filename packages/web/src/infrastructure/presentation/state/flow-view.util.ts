import type { Edge, Node } from "@xyflow/svelte";
import type { GraphNode } from "@xtc-toaster/contract";
import { isFixed } from "web/application";
import type { FlowEdge, FlowNode } from "web/application";

// The node xyflow draws: the editor's FlowNode in xyflow's terms — its type parameter and the ui fields the store
// supplies (selected, deletable). The contract data is the same object, so a component's `data` stays the contract data.
export type ViewNodeOf<T extends GraphNode["type"]> = Node<
  Extract<GraphNode, { type: T }>["data"],
  T
>;

// What xyflow draws for a level: the repository's nodes and links plus the store's selection. One-way — xyflow keeps
// its own copy of the props and every change it makes is a use case's to write back to the repository.
export type LevelView = { nodes: Node[]; edges: Edge[] };

// The store's selection of one level, by id: the same node id may stand in several group definitions
export type LevelSelection = { nodes: readonly string[]; edges: readonly string[] };

// One object per node while the node stays the same: xyflow keeps what it measured while the user node it was given
// keeps its identity, so a selection click must not rebuild the whole level (each new identity is measured again).
// The cache is per level — the root and a group's inside may hold the same ids.
export class FlowView {
  private level: string | null | undefined = undefined;
  private nodes = new Map<
    string,
    { source: FlowNode; selected: boolean; view: Node }
  >();
  private edges = new Map<
    string,
    { source: FlowEdge; selected: boolean; view: Edge }
  >();

  view(
    level: string | null,
    nodes: readonly FlowNode[],
    edges: readonly FlowEdge[],
    selection: LevelSelection,
  ): LevelView {
    if (level !== this.level) {
      this.nodes.clear();
      this.edges.clear();
      this.level = level;
    }
    const selectedNodes = new Set(selection.nodes);
    const selectedEdges = new Set(selection.edges);
    const view = {
      nodes: nodes.map((node) => this.node(node, selectedNodes.has(node.id))),
      edges: edges.map((edge) => this.edge(edge, selectedEdges.has(edge.id))),
    };
    this.forget(this.nodes, new Set(nodes.map(({ id }) => id)));
    this.forget(this.edges, new Set(edges.map(({ id }) => id)));
    return view;
  }

  private node(source: FlowNode, selected: boolean): Node {
    const cached = this.nodes.get(source.id);
    if (cached?.source === source && cached.selected === selected)
      return cached.view;
    const view = {
      ...source,
      ...(selected && { selected }),
      ...(isFixed(source.type) && { deletable: false }),
    } as Node;
    this.nodes.set(source.id, { source, selected, view });
    return view;
  }

  private edge(source: FlowEdge, selected: boolean): Edge {
    const cached = this.edges.get(source.id);
    if (cached?.source === source && cached.selected === selected)
      return cached.view;
    const view = { ...source, ...(selected && { selected }) } as Edge;
    this.edges.set(source.id, { source, selected, view });
    return view;
  }

  private forget<T>(cache: Map<string, T>, live: ReadonlySet<string>) {
    for (const id of cache.keys()) if (!live.has(id)) cache.delete(id);
  }
}
