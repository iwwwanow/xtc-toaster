import type { AnimationExport } from "@xtc-toaster/contract";
import type {
  EditorRepository,
  FlowEdge,
  FlowGroup,
  FlowNode,
  FlowRoot,
} from "../../application";

// The editor's live state: the whole toast as the store reads and writes it. `$state.raw` — every write replaces an
// array or the settings, never mutates them in place; the store hands the level to xyflow as one-way props.
export class InMemoryEditorRepository implements EditorRepository {
  private rootNodes = $state.raw<FlowNode[]>([]);
  private rootEdges = $state.raw<FlowEdge[]>([]);
  private groups = $state.raw<FlowGroup[]>([]);
  private settings = $state.raw<AnimationExport>({});

  constructor(initial: FlowRoot) {
    this.rootNodes = initial.nodes;
    this.rootEdges = initial.edges;
    this.groups = initial.groups;
    this.settings = initial.export ?? {};
  }

  get flow(): FlowRoot {
    return {
      nodes: this.rootNodes,
      edges: this.rootEdges,
      groups: this.groups,
      export: this.settings,
    };
  }

  write({ nodes, edges, groups, export: settings }: FlowRoot) {
    this.rootNodes = nodes;
    this.rootEdges = edges;
    this.groups = groups;
    this.settings = settings ?? {};
  }

  get export(): AnimationExport {
    return this.settings;
  }

  writeExport(settings: AnimationExport) {
    this.settings = settings;
  }
}
