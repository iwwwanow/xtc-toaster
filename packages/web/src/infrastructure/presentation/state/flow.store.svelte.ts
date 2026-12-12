import type {
  EditorRepository,
  Flow,
  FlowEdge,
  FlowGroup,
  FlowNode,
  FlowRoot,
  Link,
  Scope,
} from "web/application";
import { levelIn, ScopeMapper, WithoutUnexposedUseCase } from "web/application";
import type { MenuItem } from "../hooks";
import { FlowView } from "./flow-view.util";
import type { LevelSelection } from "./flow-view.util";
import type { Session } from "./editor.store.svelte";

const withoutUnexposed = new WithoutUnexposedUseCase();

const sameSelection = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

// The toast's flow on screen: what the repository holds, the level opened, the selection and the level as xyflow draws
// it. The repository owns the toast; this store only reads and writes it a level at a time.
export class FlowState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }
  readonly repository: EditorRepository;

  constructor(session: Session) {
    this.store = session;
    this.repository = session.repository;
  }

  // the toast's state is the repository's — the root level and the group definitions (each one's inside a level of
  // its own, with positions); the store reads and writes it, a level at a time (levelIn / withLevel)
  get rootNodes() {
    return this.repository.flow.nodes;
  }
  set rootNodes(nodes: FlowNode[]) {
    this.repository.write({ ...this.repository.flow, nodes });
  }
  get rootEdges() {
    return this.repository.flow.edges;
  }
  set rootEdges(edges: FlowEdge[]) {
    this.repository.write({ ...this.repository.flow, edges });
  }
  get groups(): FlowGroup[] {
    return this.repository.flow.groups;
  }
  set groups(groups: FlowGroup[]) {
    this.repository.write({ ...this.repository.flow, groups });
  }

  // the whole editor as persist saves it and the history steps through it — every level, not just the one on screen;
  // the effect that saves watches it (a read subscribes it to the repository)
  snapshot(): FlowRoot {
    return this.repository.flow;
  }

  // the levels opened, from the root down: empty — the root on screen, else the last group's inside (a group opened
  // inside another goes on the path, 19.11); ui state, not in the toast. A group gone (an undo before it was made) —
  // the path stops above it
  private view = $state<string[]>([]);
  openPath = $derived.by(() => {
    const path: FlowGroup[] = [];
    for (const id of this.view) {
      const group = this.groups.find((group) => group.id === id);
      if (!group) break;
      path.push(group);
    }
    return path;
  });
  openGroup = $derived(this.openPath.at(-1));

  // the level on screen — the key the selection is kept by: the same node id may stand at the root and in group
  // definitions
  get level(): string | null {
    return this.openGroup?.id ?? null;
  }

  // the level as the repository holds it — what every rule reads and the components' own data
  get nodes(): FlowNode[] {
    return levelIn(this.repository.flow, this.level).nodes;
  }
  get edges(): FlowEdge[] {
    return levelIn(this.repository.flow, this.level).edges;
  }
  // an edit of the level on screen written back through the repository; inside a group also what it takes from the
  // group's instances (setOpenGroup)
  writeLevel(nodes: FlowNode[], edges: FlowEdge[]) {
    const open = this.openGroup;
    if (open) return this.setOpenGroup({ ...open, nodes, edges });
    this.repository.write({ ...this.repository.flow, nodes, edges });
  }
  writeNodes(nodes: FlowNode[]) {
    this.writeLevel(nodes, this.edges);
  }
  writeEdges(edges: FlowEdge[]) {
    this.writeLevel(this.nodes, edges);
  }

  // an edit inside a group, and what it takes from its instances, at the root and inside other groups: a param no
  // longer exposed — their own values for it and their links out of it (withoutUnexposed); the same edit, the same
  // history step
  private setOpenGroup(edited: FlowGroup) {
    const root = this.repository.flow;
    const groups = root.groups.map((group) =>
      group.id === edited.id ? edited : group,
    );
    const pruned = withoutUnexposed.execute({
      nodes: root.nodes,
      edges: root.edges,
      groups,
    });
    this.repository.write({
      ...root,
      nodes: pruned.nodes,
      edges: pruned.edges,
      groups: pruned.groups,
    });
  }

  // the level on screen inside the whole toast — every check of an edit (a link, a drop, a delete) sees what it touches
  get scope(): Scope {
    return ScopeMapper.of(this.repository.flow, this.level);
  }

  // What xyflow has selected, by level and id; UI state, not in the toast. Kept through undo / redo and switching
  // levels, dropped with the level (import, clear, a group gone) and with the nodes (a delete). xyflow's
  // onselectionchange is its only writer — the store hands the map back down as part of the view nodes
  private selection = $state.raw(new Map<string | null, LevelSelection>());
  selectionOf(level: string | null): LevelSelection {
    return this.selection.get(level) ?? { nodes: [], edges: [] };
  }
  select(selection: LevelSelection) {
    const level = this.level;
    const was = this.selectionOf(level);
    if (
      sameSelection(was.nodes, selection.nodes) &&
      sameSelection(was.edges, selection.edges)
    )
      return;
    this.selection = new Map(this.selection).set(level, {
      nodes: [...selection.nodes],
      edges: [...selection.edges],
    });
  }
  // an edit that selects its own result (a new instance, ungrouped nodes)
  selectOnly(nodes: readonly string[]) {
    this.selection = new Map(this.selection).set(this.level, {
      nodes: [...nodes],
      edges: [],
    });
  }
  forgetSelection(nodes: readonly string[]) {
    if (nodes.length === 0) return;
    const level = this.level;
    const was = this.selectionOf(level);
    const gone = new Set(nodes);
    if (!was.nodes.some((id) => gone.has(id))) return;
    this.selection = new Map(this.selection).set(level, {
      nodes: was.nodes.filter((id) => !gone.has(id)),
      edges: was.edges,
    });
  }
  // a level is gone (its group was deleted) — its selection with it
  dropLevel(level: string) {
    if (!this.selection.has(level)) return;
    const selection = new Map(this.selection);
    selection.delete(level);
    this.selection = selection;
  }
  // the selected nodes of the level on screen — the selection's toolbar
  selectedNodes = $derived.by(() => {
    const ids = new Set(this.selectionOf(this.level).nodes);
    return this.nodes.filter(({ id }) => ids.has(id));
  });

  // The level as xyflow draws it: the repository's nodes and links plus the store's selection, one-way. xyflow writes
  // to its own copy of the props, so every change it makes comes back as an event and a write through the store
  private flowView = new FlowView();
  private levelView = $derived.by(() =>
    this.flowView.view(
      this.level,
      this.nodes,
      this.edges,
      this.selectionOf(this.level),
    ),
  );
  flowNodes = $derived(this.levelView.nodes);
  flowEdges = $derived(this.levelView.edges);

  // a node is being dragged: the drag and what its drop does (going into a link) are one step, however long it
  // pauses on the way — App records no step until it's let go
  dragging = $state(false);
  // the link the dragged node would go into if let go now — LinkEdge highlights it
  dropLink = $state<string | null>(null);
  // the node a pixel wire would go into if let go now, over its frame (linkOntoNode) — Editor highlights it
  dropNode = $state.raw<{ node: string; link: Link } | null>(null);
  // the node type (or group) being dragged out of the left menu — a drag's data can't be read before the drop
  menuDrag: MenuItem | null = null;

  // into a group's inside (double click, `open`) — one level down from the one on screen; back up to a group on the
  // path or to the root, null (the breadcrumbs). Not during a drag
  openView(group: string | null) {
    if (this.dragging) return;
    const path = this.openPath.map(({ id }) => id);
    if (group === null) this.view = [];
    else if (path.includes(group))
      this.view = path.slice(0, path.indexOf(group) + 1);
    else if (this.groups.some(({ id }) => id === group))
      this.view = [...path, group];
  }

  // a whole flow in place of the editor's (import, clear) — the view goes to the root, the selection is dropped
  setFlow(flow: Flow) {
    this.repository.write({
      nodes: flow.nodes,
      edges: flow.edges,
      groups: flow.groups ?? [],
      export: flow.export ?? {},
    });
    this.selection = new Map();
    this.view = [];
  }

  // an undo / redo wrote the whole toast: the selection is kept for the levels that are still there, the view stays on
  // the root or a group still on the path
  keepLevels() {
    const levels = new Set<string | null>([
      null,
      ...this.groups.map(({ id }) => id),
    ]);
    this.selection = new Map(
      [...this.selection].filter(([level]) => levels.has(level)),
    );
    this.view = this.openPath.map(({ id }) => id);
  }
}
