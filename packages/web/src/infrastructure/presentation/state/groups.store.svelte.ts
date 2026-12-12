import { GroupSelectionUseCase, HoldsUseCase, UngroupUseCase } from "web/application";
import type { FlowNode, Message } from "web/application";
import type { Session } from "./editor.store.svelte";

const holds = new HoldsUseCase();

// A group: the selection into one, an instance back into nodes, its name and whether it still holds an instance.
export class GroupsState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }

  private readonly groupSelection: GroupSelectionUseCase;
  private readonly ungroupUseCase: UngroupUseCase;

  constructor(session: Session) {
    this.store = session;
    this.groupSelection = new GroupSelectionUseCase(session.idPort);
    this.ungroupUseCase = new UngroupUseCase(session.idPort);
  }

  // why the last `group` was refused — shown in the selection's toolbar until the selection changes
  groupError = $state<Message | null>(null);

  // the selected nodes of the level on screen into a new group, an instance in their place (groupSelection) — inside
  // a group it nests there; one step. `sizes` — what xyflow measured the selected nodes at, for the box they stand in
  groupSelected(
    selected: readonly string[],
    sizes?: ReadonlyMap<string, { width?: number; height?: number }>,
  ) {
    const flow = this.session.flow;
    const root = {
      nodes: flow.rootNodes,
      edges: flow.rootEdges,
      groups: flow.groups,
    };
    const result = this.groupSelection.execute(
      root,
      selected,
      flow.level,
      sizes,
    );
    if ("error" in result) {
      this.groupError = result.error;
      return;
    }
    this.groupError = null;
    flow.groups = result.groups;
    flow.rootNodes = result.nodes;
    flow.rootEdges = result.edges;
    flow.selectOnly([result.instance]);
  }

  // an instance back into its nodes, selected; the group stays in the left menu; one step
  ungroup(instance: string) {
    const flow = this.session.flow;
    const root = {
      nodes: flow.rootNodes,
      edges: flow.rootEdges,
      groups: flow.groups,
    };
    const result = this.ungroupUseCase.execute(root, instance, flow.level);
    if (!result) return;
    flow.groups = result.groups;
    flow.rootNodes = result.nodes;
    flow.rootEdges = result.edges;
    flow.selectOnly(result.restored);
  }

  // how many instances of a group stand at the root and inside other groups
  instancesOf(group: string): number {
    const isOf = (node: FlowNode) =>
      node.type === "group" && node.data.group === group;
    return [this.session.flow.rootNodes, ...this.session.flow.groups.map(({ nodes }) => nodes)].reduce(
      (sum, nodes) => sum + nodes.filter(isOf).length,
      0,
    );
  }

  // whether an instance of the group may go onto the level on screen — not into itself or a group it holds (19.11)
  canNest(group: string): boolean {
    const open = this.session.flow.openGroup;
    return !open || !holds.execute(this.session.flow.groups, group, open.id);
  }

  // a group's name — its instances' legend, the breadcrumb, the left menu; empty keeps the old one
  renameGroup(id: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    this.session.flow.groups = this.session.flow.groups.map((group) =>
      group.id === id ? { ...group, name: trimmed } : group,
    );
  }

  // a group no instance uses goes from the left menu; one step
  removeGroup(id: string) {
    if (this.instancesOf(id) > 0) return;
    this.session.flow.groups = this.session.flow.groups.filter((group) => group.id !== id);
    this.session.flow.dropLevel(id);
  }
}
