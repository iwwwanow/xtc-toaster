import type { XYPosition } from "@xyflow/svelte";
import type { AppConfig } from "../../config";
import {
  drivenValues,
  expandGroups,
  graphAtFrame,
  GROUP_SEPARATOR,
  instanceOf,
  UPLOAD_MAX_MEGAPIXELS,
  type AnimationExport,
  type AnimationFormat,
  type RenderErrorMessage,
  type ServerMessage,
} from "@xtc-toaster/contract";
import {
  AddLinkedTrackUseCase,
  AnimatedParamsUseCase,
  CanConnectUseCase,
  ConnectLinkUseCase,
  CreateInstanceUseCase,
  CreateNodeUseCase,
  DeleteNodesUseCase,
  DownloadFileUseCase,
  EmptyFlowUseCase,
  ExposedParamsUseCase,
  ExportToastUseCase,
  FrameGraphUseCase,
  FromToastFileUseCase,
  GroupSelectionUseCase,
  HoldsUseCase,
  InsertOnLinkUseCase,
  LeaveCopiesBehindUseCase,
  MoveNodesUseCase,
  ParamBoundsOfUseCase,
  ParamOfUseCase,
  ParamValueUseCase,
  RecordStepUseCase,
  RedoUseCase,
  RemoveLayerUseCase,
  RemoveRowEdgesUseCase,
  RemoveTrackUseCase,
  RenderFrameUseCase,
  SaveEditorUseCase,
  SeedTrackUseCase,
  TrackParamUseCase,
  UndoUseCase,
  UngroupUseCase,
  UnlinkUseCase,
  UploadImageUseCase,
  WithLinkUseCase,
  WithoutUnexposedUseCase,
} from "../../application";
import { clampPlayhead, nextFrame, nodeLabel } from "../hooks";
import {
  groupOf,
  itemGroup,
  levelIn,
  scopeOf,
  toGraph,
  ToastFileError,
  type EditorRepository,
  type FileDownloadPort,
  type Flow,
  type FlowEdge,
  type FlowGroup,
  type FlowNode,
  type FlowNodeOf,
  type FlowPosition,
  type FlowRoot,
  type HistoryRepository,
  type ImageUploadPort,
  type Link,
  type MenuItem,
  type MenuNodeType,
  type PersistRepository,
  type RenderSocketPort,
  type Scope,
} from "../../application";
import { t } from "../localization";
import { FlowView, type LevelSelection } from "./flow-view.util";
import { base64ToBlob } from "./rendered.util";

// the rules the store calls; the stage-5 ports take over the instances
const addLinkedTrack = new AddLinkedTrackUseCase();
const animatedParams = new AnimatedParamsUseCase();
const canConnectUseCase = new CanConnectUseCase();
const createInstance = new CreateInstanceUseCase();
const createNode = new CreateNodeUseCase();
const emptyFlow = new EmptyFlowUseCase();
const exposedParams = new ExposedParamsUseCase();
const fromToastFile = new FromToastFileUseCase();
const groupSelection = new GroupSelectionUseCase();
const holds = new HoldsUseCase();
const insertOnLinkUseCase = new InsertOnLinkUseCase();
const leaveCopiesBehindUseCase = new LeaveCopiesBehindUseCase();
const paramBoundsOf = new ParamBoundsOfUseCase();
const paramOf = new ParamOfUseCase();
const paramValue = new ParamValueUseCase();
const removeLayerUseCase = new RemoveLayerUseCase();
const removeRowEdges = new RemoveRowEdgesUseCase();
const removeTrackUseCase = new RemoveTrackUseCase();
const seedTrackUseCase = new SeedTrackUseCase();
const trackParam = new TrackParamUseCase();
const ungroupUseCase = new UngroupUseCase();
const withLinkUseCase = new WithLinkUseCase();
const withoutAnimation = new FrameGraphUseCase();
const withoutUnexposed = new WithoutUnexposedUseCase();

const UPLOAD_ERRORS: Record<string, string> = {
  // the server checks megapixels and bytes; MP read like MB (the sister's test), so one number in MB: a photo
  // jpeg is ≈ 0.5 MB per MP — the pixel limit binds first. Approximate: a png of the same size passes at several MB
  "too-large": t("store.uploadTooLarge", { megapixels: UPLOAD_MAX_MEGAPIXELS * 0.5 }),
  "unsupported-format": t("store.uploadUnsupportedFormat"),
};

// the file's extension from the url the server made — the format the file was rendered in
const extensionOf = (url: string) => url.slice(url.lastIndexOf(".") + 1);

// the same ids, whatever their order
const sameSelection = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

// what the store is built with — composed in composition/presentation.module.ts: the editor's repositories and the ports of the server
// and the browser
export type SessionDependencies = {
  repository: EditorRepository;
  history: HistoryRepository;
  persist: PersistRepository;
  upload: ImageUploadPort;
  socket: RenderSocketPort;
  download: FileDownloadPort;
  // read once in src/config.ts, passed down from the entrypoint (arch-bnd-08)
  config: AppConfig;
};

// the view model: the UI state of the editor on top of its repositories. One instance per page — composition/presentation.module.ts
// builds it, the tree gets it as a prop down to Editor, and Editor hands it down as context (editor.context.ts)
export class Session {
  // the release tag (bottom-left) and the dev-only `?menu` link (left menu) — from the config the entrypoint loaded
  readonly appVersion: string;
  readonly menuHref: string | undefined;

  // the toast's state is the repository's — the root level and the group definitions (each one's inside a level of
  // its own, with positions); the store reads and writes it, a level at a time (levelIn / withLevel)
  private get rootNodes() {
    return this.repository.flow.nodes;
  }
  private set rootNodes(nodes: FlowNode[]) {
    this.repository.write({ ...this.repository.flow, nodes });
  }
  private get rootEdges() {
    return this.repository.flow.edges;
  }
  private set rootEdges(edges: FlowEdge[]) {
    this.repository.write({ ...this.repository.flow, edges });
  }
  get groups(): FlowGroup[] {
    return this.repository.flow.groups;
  }
  set groups(groups: FlowGroup[]) {
    this.repository.write({ ...this.repository.flow, groups });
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
  private get level(): string | null {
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
  private writeLevel(nodes: FlowNode[], edges: FlowEdge[]) {
    const open = this.openGroup;
    if (open) return this.setOpenGroup({ ...open, nodes, edges });
    this.repository.write({ ...this.repository.flow, nodes, edges });
  }
  private writeNodes(nodes: FlowNode[]) {
    this.writeLevel(nodes, this.edges);
  }
  private writeEdges(edges: FlowEdge[]) {
    this.writeLevel(this.nodes, edges);
  }

  // What xyflow has selected, by level and id; UI state, not in the toast. Kept through undo / redo and switching
  // levels, dropped with the level (import, clear, a group gone) and with the nodes (a delete). xyflow's
  // onselectionchange is its only writer — the store hands the map back down as part of the view nodes
  private selection = $state.raw(new Map<string | null, LevelSelection>());
  private selectionOf(level: string | null): LevelSelection {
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
  private selectOnly(nodes: readonly string[]) {
    this.selection = new Map(this.selection).set(this.level, {
      nodes: [...nodes],
      edges: [],
    });
  }
  private forgetSelection(nodes: readonly string[]) {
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
    return scopeOf(this.repository.flow, this.level);
  }

  connected = $state(false);
  // the socket closed (a deploy restarts the container, the network dropped) and is reconnecting —
  // not set before the first open, so the page doesn't flash it on load
  serverUnavailable = $state(false);
  uploading = $state(false);
  rendering = $state(false);
  // png of the last sent requestId — output shows it, download saves the same bytes
  rendered = $state.raw<{ blob: Blob; url: string } | null>(null);
  // render-error of the last sent requestId — the only error shown in the ui, the rest is console.error
  renderError = $state.raw<Pick<
    RenderErrorMessage,
    "message" | "nodeId"
  > | null>(null);
  // shown in the input node — a rejected upload otherwise looks like the picture just did not change
  uploadError = $state<string | null>(null);
  // shown in the right panel under the import button
  importError = $state<string | null>(null);

  // undo / redo: whole-toast states, a step once an edit settles (App → recordHistory)
  private readonly recordStepUseCase: RecordStepUseCase;
  private readonly undoUseCase: UndoUseCase;
  private readonly redoUseCase: RedoUseCase;
  // the gestures of the level on screen — each one write of the repository (stage-5 ports)
  private readonly moveNodesUseCase: MoveNodesUseCase;
  private readonly deleteNodesUseCase: DeleteNodesUseCase;
  private readonly unlinkUseCase: UnlinkUseCase;
  private readonly connectLinkUseCase: ConnectLinkUseCase;
  // the toast's files and the server (stage-5 ports): saved, uploaded, drawn, downloaded
  private readonly saveEditorUseCase: SaveEditorUseCase;
  private readonly uploadImageUseCase: UploadImageUseCase;
  private readonly renderFrameUseCase: RenderFrameUseCase;
  private readonly downloadFileUseCase: DownloadFileUseCase;
  private readonly exportToastUseCase: ExportToastUseCase;

  private readonly repository: EditorRepository;
  private readonly history: HistoryRepository;
  // the connection and the animation export go through the port from here: the store keeps what they show (connected,
  // serverUnavailable, progress) and the socket only carries the messages
  private readonly socket: RenderSocketPort;

  constructor({
    repository,
    history,
    persist,
    upload,
    socket,
    download,
    config,
  }: SessionDependencies) {
    this.repository = repository;
    this.history = history;
    this.socket = socket;
    this.appVersion = config.appVersion;
    this.menuHref = config.debugToastsUrl ? "/?menu" : undefined;
    this.recordStepUseCase = new RecordStepUseCase(repository, history);
    this.undoUseCase = new UndoUseCase(repository, history);
    this.redoUseCase = new RedoUseCase(repository, history);
    this.moveNodesUseCase = new MoveNodesUseCase(repository);
    this.deleteNodesUseCase = new DeleteNodesUseCase(repository);
    this.unlinkUseCase = new UnlinkUseCase(repository);
    this.connectLinkUseCase = new ConnectLinkUseCase(repository);
    this.saveEditorUseCase = new SaveEditorUseCase(repository, persist);
    this.uploadImageUseCase = new UploadImageUseCase(repository, upload);
    this.renderFrameUseCase = new RenderFrameUseCase(socket);
    this.downloadFileUseCase = new DownloadFileUseCase(download);
    this.exportToastUseCase = new ExportToastUseCase(repository, download);
    this.syncHistory();
  }
  canUndo = $state(false);
  canRedo = $state(false);

  // a node is being dragged: the drag and what its drop does (going into a link) are one step, however long it
  // pauses on the way — App records no step until it's let go
  dragging = $state(false);
  // the link the dragged node would go into if let go now — LinkEdge highlights it
  dropLink = $state<string | null>(null);
  // the node a pixel wire would go into if let go now, over its frame (linkOntoNode) — Editor highlights it
  dropNode = $state.raw<{ node: string; link: Link } | null>(null);
  // the node type (or group) being dragged out of the left menu — a drag's data can't be read before the drop
  menuDrag: MenuItem | null = null;

  // bumped when the graph is replaced as a whole (import, clear) — Editor arranges it (elk) and fits the view
  replaced = $state(0);

  // how render-animation writes the file (format, loop) — the toast's, saved with it; {} — the defaults
  get exportSettings(): AnimationExport {
    return this.repository.export;
  }
  set exportSettings(settings: AnimationExport) {
    this.repository.writeExport(settings);
  }
  exportFormat = $derived<AnimationFormat>(this.exportSettings.format ?? "gif");

  // a render-animation running: frames done of frames; null — no export
  exporting = $state.raw<{ frame: number; frames: number } | null>(null);
  // shown under the export button
  exportError = $state<string | null>(null);

  locked = $derived(
    !this.connected ||
      this.uploading ||
      this.rendering ||
      this.exporting !== null,
  );
  // the animation node stays live during a render: scrubbing and setting keys would otherwise wait for every frame's
  // render, and latest-wins already drops what they make stale. Not during an export: the server takes one message
  // at a time, and a render sent now would replace the waiting export
  animationLocked = $derived(
    !this.connected || this.uploading || this.exporting !== null,
  );
  imageId = $derived(
    this.rootNodes.find(
      (node): node is FlowNodeOf<"input"> => node.type === "input",
    )?.data.imageId ?? null,
  );
  animationNode = $derived(
    this.rootNodes.find(
      (node): node is FlowNodeOf<"animation"> => node.type === "animation",
    ),
  );

  // ui state, not in the toast; the wanted frame stays while `frames` shrinks and grows back
  private playhead = $state(0);
  frame = $derived(
    this.animationNode
      ? clampPlayhead(this.playhead, this.animationNode.data)
      : 0,
  );

  private graph = $derived(
    toGraph(this.rootNodes, this.rootEdges, this.exportSettings, this.groups),
  );
  // the groups' instances turned into their insides — what is rendered, what the tracks reach
  private expanded = $derived(expandGroups(this.graph));
  // what the tracks and the value nodes put into the params at the playhead; inside a group — what its own value and
  // factor nodes put there (its instances may each be animated apart)
  private driven = $derived(
    this.openGroup
      ? drivenValues(
          toGraph(this.openGroup.nodes, this.openGroup.edges),
          this.frame,
        )
      : drivenValues(this.expanded, this.frame),
  );
  // what one render needs: the frame under the playhead, without the animation node, the groups expanded
  private frameGraph = $derived(
    withoutAnimation.execute(graphAtFrame(this.expanded, this.frame)),
  );
  // only what goes to the server — where the nodes stand and what is selected don't count as a graph change
  graphKey = $derived(JSON.stringify(this.frameGraph));

  // the ids the port handed back: requestId — the last render, exportId — the running export. An answer under an older
  // id is stale — a newer request was sent
  private requestId = 0;
  private exportId: number | null = null;

  // the whole editor as persist saves it and the history steps through it — every level, not just the one on screen;
  // the effect that saves watches it (a read subscribes it to the repository)
  snapshot(): FlowRoot {
    return this.repository.flow;
  }

  // the editor survives a reload: what is on screen is saved, and the same settled moment is a step of undo history
  save() {
    this.saveEditorUseCase.execute();
    this.recordHistory();
  }

  private syncHistory() {
    this.canUndo = this.history.canUndo;
    this.canRedo = this.history.canRedo;
  }

  // the history starts over from what's on screen — dev's debug toast / picture on open aren't edits to undo
  restartHistory() {
    this.history.reset(this.repository.flow);
    this.syncHistory();
  }

  // a replaced graph (import, clear) is one step: the arrange that follows it (Editor) goes into that step
  amendHistory() {
    this.history.settle(this.repository.flow);
  }

  // an edit has settled — a step back to before it
  recordHistory() {
    if (this.recordStepUseCase.execute()) this.syncHistory();
  }

  undo() {
    this.step(this.undoUseCase);
  }

  redo() {
    this.step(this.redoUseCase);
  }

  // not during an export or an upload — the editor is locked then. An edit still settling is a step of its own,
  // so an undo right after it takes back that edit, not the one before
  private step(move: UndoUseCase | RedoUseCase) {
    if (this.exporting !== null || this.uploading) return;
    this.recordHistory();
    if (move.execute()) this.keepLevels();
    this.syncHistory();
  }

  // a whole flow in place of the editor's (import, clear) — the view goes to the root, the selection is dropped
  private setFlow(flow: Flow) {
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
  private keepLevels() {
    const levels = new Set<string | null>([
      null,
      ...this.groups.map(({ id }) => id),
    ]);
    this.selection = new Map(
      [...this.selection].filter(([level]) => levels.has(level)),
    );
    this.view = this.openPath.map(({ id }) => id);
  }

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

  // why the last `group` was refused — shown in the selection's toolbar until the selection changes
  groupError = $state<string | null>(null);

  // the selected nodes of the level on screen into a new group, an instance in their place (groupSelection) — inside
  // a group it nests there; one step. `sizes` — what xyflow measured the selected nodes at, for the box they stand in
  groupSelected(
    selected: readonly string[],
    sizes?: ReadonlyMap<string, { width?: number; height?: number }>,
  ) {
    const root = {
      nodes: this.rootNodes,
      edges: this.rootEdges,
      groups: this.groups,
    };
    const result = groupSelection.execute(root, selected, this.level, undefined, sizes);
    if ("error" in result) {
      this.groupError = result.error;
      return;
    }
    this.groupError = null;
    this.groups = result.groups;
    this.rootNodes = result.nodes;
    this.rootEdges = result.edges;
    this.selectOnly([result.instance]);
  }

  // an instance back into its nodes, selected; the group stays in the left menu; one step
  ungroup(instance: string) {
    const root = {
      nodes: this.rootNodes,
      edges: this.rootEdges,
      groups: this.groups,
    };
    const result = ungroupUseCase.execute(root, instance, this.level);
    if (!result) return;
    this.groups = result.groups;
    this.rootNodes = result.nodes;
    this.rootEdges = result.edges;
    this.selectOnly(result.restored);
  }

  // how many instances of a group stand at the root and inside other groups
  instancesOf(group: string): number {
    const isOf = (node: FlowNode) =>
      node.type === "group" && node.data.group === group;
    return [this.rootNodes, ...this.groups.map(({ nodes }) => nodes)].reduce(
      (sum, nodes) => sum + nodes.filter(isOf).length,
      0,
    );
  }

  // whether an instance of the group may go onto the level on screen — not into itself or a group it holds (19.11)
  canNest(group: string): boolean {
    const open = this.openGroup;
    return !open || !holds.execute(this.groups, group, open.id);
  }

  // a group's name — its instances' legend, the breadcrumb, the left menu; empty keeps the old one
  renameGroup(id: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    this.groups = this.groups.map((group) =>
      group.id === id ? { ...group, name: trimmed } : group,
    );
  }

  connect() {
    this.socket.connect({
      open: () => {
        this.connected = true;
        this.serverUnavailable = false;
      },
      close: () => {
        console.error("ws disconnected");
        this.connected = false;
        this.serverUnavailable = true;
        // an in-flight response is lost — the graph is re-sent after reconnect
        this.rendering = false;
        this.stop();
        if (this.exporting)
          this.endExport(t("store.connectionLost"));
      },
      message: (message) => this.receive(message),
    });
  }

  // true — the picture is in the input node now
  async upload(file: File): Promise<boolean> {
    this.uploading = true;
    try {
      await this.uploadImageUseCase.execute(file);
      this.uploadError = null;
      return true;
    } catch (error) {
      console.error("upload failed", error);
      this.uploadError =
        (error instanceof Error && UPLOAD_ERRORS[error.message]) ||
        t("store.uploadFailed");
      return false;
    } finally {
      this.uploading = false;
    }
  }

  // a node from the left menu, dropped at a flow position — unlinked until the user links it, or dropped onto a
  // link — into it; one step either way
  addNode(item: MenuItem, position: XYPosition, link?: string | null) {
    const node = this.menuNode(item, position);
    if (!node) return;
    this.writeNodes([...this.nodes, node]);
    if (link) this.insertOnLink(node.id, link);
  }

  // what a menu item makes: a node of that type, or an instance of that group. None: a second animation node (one per
  // graph, at the root), an animation inside a group, a group into itself or one it holds (canNest), a group that's gone
  private menuNode(item: MenuItem, position: XYPosition): FlowNode | null {
    const group = itemGroup(item);
    if (group !== null)
      return this.canNest(group) && this.groups.some(({ id }) => id === group)
        ? createInstance.execute(group, position)
        : null;
    if (item === "animation" && (this.animationNode || this.openGroup))
      return null;
    return createNode.execute(item as MenuNodeType, position);
  }

  // a group no instance uses goes from the left menu; one step
  removeGroup(id: string) {
    if (this.instancesOf(id) > 0) return;
    this.groups = this.groups.filter((group) => group.id !== id);
    if (this.selection.has(id)) {
      const selection = new Map(this.selection);
      selection.delete(id);
      this.selection = selection;
    }
  }

  // a node dragged onto a link and let go goes into it: A → node → B. A value onto a param link takes the param's
  // number, as one wired in by hand (seedValue) — the field shows it, an unkeyed track changes nothing
  insertOnLink(nodeId: string, edgeId: string) {
    const link = this.edges.find(({ id }) => id === edgeId);
    const edges = insertOnLinkUseCase.execute(
      this.nodes,
      this.edges,
      nodeId,
      edgeId,
      this.scope,
    );
    if (!edges) return;
    if (link?.sourceHandle)
      this.seedValue({
        source: link.source,
        sourceHandle: link.sourceHandle,
        target: nodeId,
      });
    this.writeEdges(edges);
  }

  // deletions xyflow made: the nodes go with their links, their sources linked on to what they fed (keepChain) —
  // A → node → B becomes A → B; the links alone — they just go. The deleted nodes leave the selection; one step
  remove(removed: { nodes: readonly string[]; edges: readonly FlowEdge[] }) {
    this.deleteNodesUseCase.execute(this.level, removed);
    this.forgetSelection(removed.nodes);
  }

  // Alt + drag: copies left where the dragged nodes stood, with their links; the dragged ones go on as the copies
  leaveCopiesBehind(dragged: string[]) {
    const result = leaveCopiesBehindUseCase.execute(this.nodes, this.edges, dragged);
    if (!result) return;
    this.writeLevel(result.nodes, result.edges);
  }

  // a link the node may go into — asked on every move of a drag; a menu item — one still in the menu
  canInsertOnLink(node: string | MenuItem, edgeId: string) {
    if (node === this.menuDrag) {
      const created = this.menuNode(node, { x: 0, y: 0 });
      return (
        created !== null &&
        insertOnLinkUseCase.execute(
          [...this.nodes, created],
          this.edges,
          created.id,
          edgeId,
          this.scope,
        ) !== null
      );
    }
    return (
      insertOnLinkUseCase.execute(this.nodes, this.edges, node, edgeId, this.scope) !== null
    );
  }

  // a param change is a graph change → App sends a new render
  setNodeData(id: string, data: FlowNode["data"]) {
    this.writeNodes(
      this.nodes.map((node) =>
        node.id === id ? ({ ...node, data } as FlowNode) : node,
      ),
    );
  }

  // where a drag let the nodes go — xyflow's payload holds every node of the gesture, already at its final position.
  // Nothing is written while the gesture runs: a write would put the nodes back where they stood
  moveNodes(moved: readonly { id: string; position: FlowPosition }[]) {
    this.moveNodesUseCase.execute(this.level, moved);
  }

  // a layers row goes away with its link
  removeLayerRow(nodeId: string, layerId: string) {
    const node = this.nodes.find(
      (node): node is FlowNodeOf<"layers"> =>
        node.id === nodeId && node.type === "layers",
    );
    if (!node) return;
    this.writeEdges(removeRowEdges.execute(this.edges, nodeId, layerId));
    this.setNodeData(nodeId, {
      layers: removeLayerUseCase.execute(node.data.layers, layerId),
    });
  }

  // a param's value at the playhead; null — no track with keys and no value node drives it. An instance's exposed
  // param is what reaches its inner node
  animatedValue(nodeId: string, param: string): number | null {
    const node = this.nodes.find(({ id }) => id === nodeId);
    const exposed =
      node?.type === "group"
        ? exposedParams.execute(this.groups, groupOf(this.groups, node)).find(
            ({ id }) => id === param,
          )
        : undefined;
    if (exposed)
      return (
        this.driven.get([nodeId, ...exposed.path].join(GROUP_SEPARATOR))?.[
          exposed.endParam
        ] ?? null
      );
    return this.driven.get(nodeId)?.[param] ?? null;
  }

  // the value or factor node a param is wired into — it sets the param, not a track; null — none
  driverOf(nodeId: string, param: string): "value" | "factor" | null {
    const link = this.edges.find(
      ({ source, sourceHandle }) => source === nodeId && sourceHandle === param,
    );
    const type = link && this.nodes.find(({ id }) => id === link.target)?.type;
    return type === "value" || type === "factor" ? type : null;
  }

  // a moved playhead is a new frame → App sends a new render, if the picture changes on it
  setPlayhead(frame: number) {
    this.playhead = frame;
  }

  // Play, one frame at a time: a frame is rendered, then the playhead moves on and the next one is rendered. A frame
  // is shown no shorter than 1 / fps, but as long as its render takes — no frames rendered ahead yet
  // (`docs/backlog/2026-11-06_play-frame-cache-on-client.md`)
  playing = $state(false);
  canRender = $derived(this.connected && this.imageId !== null);
  private playTimer: ReturnType<typeof setTimeout> | undefined;
  private frameShownAt = 0;

  togglePlay() {
    if (this.playing) return this.stop();
    if (!this.animationNode || !this.canRender) return;
    this.playing = true;
    this.frameShownAt = performance.now();
    this.nextAfterFrame();
  }

  stop() {
    this.playing = false;
    clearTimeout(this.playTimer);
  }

  private nextAfterFrame() {
    const node = this.animationNode;
    if (!this.playing || !node || !this.canRender) return this.stop();
    const wait = Math.max(
      0,
      1000 / node.data.fps - (performance.now() - this.frameShownAt),
    );
    clearTimeout(this.playTimer);
    this.playTimer = setTimeout(() => this.advance(), wait);
  }

  private advance() {
    const node = this.animationNode;
    if (!this.playing || !node) return this.stop();
    const before = this.graphKey;
    this.playhead = nextFrame(this.frame, node.data);
    this.frameShownAt = performance.now();
    // the same picture (keys hold still here) — no render to wait for, App sends nothing
    if (this.graphKey === before) this.nextAfterFrame();
  }

  // a track goes away with its link and keys
  removeTrack(nodeId: string, trackId: string) {
    const node = this.animationNode;
    if (node?.id !== nodeId) return;
    this.writeEdges(removeRowEdges.execute(this.edges, nodeId, trackId));
    this.setNodeData(nodeId, {
      ...node.data,
      tracks: removeTrackUseCase.execute(node.data.tracks, trackId),
    });
  }

  // a param linked into an empty track: the first key, at the playhead with the param's value
  seedTrack({ source, sourceHandle, target, targetHandle }: Link) {
    const node = this.animationNode;
    if (node?.id !== target || !sourceHandle || !targetHandle) return;
    const param = paramOf.execute(this.nodes, this.edges, source, sourceHandle);
    const value =
      param && paramValue.execute(this.nodes, param.node.id, param.param, this.groups);
    if (value !== null)
      this.setNodeData(target, {
        ...node.data,
        tracks: seedTrackUseCase.execute(node.data.tracks, targetHandle, this.frame, value),
      });
  }

  // a param wired into a value or a factor nothing is wired into yet: it takes the param's number (a factor — where it
  // sits in the param's range) — the picture doesn't jump (like a track's first key). Through a delay — the param behind it
  seedValue({ source, sourceHandle, target }: Link) {
    const node = this.nodes.find(({ id }) => id === target);
    if ((node?.type !== "value" && node?.type !== "factor") || !sourceHandle)
      return;
    if (this.edges.some((edge) => edge.target === target && edge.sourceHandle))
      return;
    const param = paramOf.execute(this.nodes, this.edges, source, sourceHandle);
    const value =
      param && paramValue.execute(this.nodes, param.node.id, param.param, this.groups);
    if (value === null) return;
    if (node.type === "value") return this.setNodeData(target, { value });
    const bounds = paramBoundsOf.execute(this.groups, param!.node, param!.param);
    if (bounds)
      this.setNodeData(target, {
        factor: (value - bounds.min) / (bounds.max - bounds.min),
      });
  }

  // A param's wire dropped on `+ track` (09.11): a new track on top, linked to that param, with its first key.
  // A param that drives a track already makes none — a second track would take its link and strand the first
  // one's keys (dropped on a track's handle, the link does move: that is asked for). Two steps: the track, then —
  // once its handle is measured (`linkTrack`) — the link; a link before its handle is drawn nowhere (xyflow #008)
  addLinkedTrack(source: string, sourceHandle: string): Link | null {
    const node = this.animationNode;
    if (!node || this.animationLocked || this.openGroup) return null;
    if (
      this.edges.some(
        (edge) =>
          edge.target === node.id &&
          edge.source === source &&
          edge.sourceHandle === sourceHandle,
      )
    )
      return null;
    const tracks = addLinkedTrack.execute(
      this.nodes,
      this.edges,
      node.id,
      node.data.tracks,
      paramOf.execute(this.nodes, this.edges, source, sourceHandle)?.node.id ?? source,
    );
    // the row the input did not have — the use case owns where it went
    const added = tracks.find(
      ({ id }) => !node.data.tracks.some((track) => track.id === id),
    )!;
    const link = {
      source,
      sourceHandle,
      target: node.id,
      targetHandle: added.id,
    };
    const nodes = this.nodes.map((n) =>
      n.id === node.id
        ? ({ ...n, data: { ...node.data, tracks } } as FlowNode)
        : n,
    );
    if (!canConnectUseCase.execute(nodes, this.edges, link, this.scope)) return null;
    this.writeNodes(nodes);
    return link;
  }

  linkTrack(link: Link) {
    if (!this.canConnect(link)) return;
    const { source, sourceHandle, target, targetHandle } = link;
    this.writeEdges([
      ...this.edges,
      {
        id: `xy-edge__${source}${sourceHandle}-${target}${targetHandle}`,
        ...link,
      },
    ]);
    this.seedTrack(link);
  }

  // the param a track drives, its value in the node's own data
  trackParamValue(nodeId: string, trackId: string): number | null {
    const param = trackParam.execute(this.nodes, this.edges, nodeId, trackId);
    return param
      ? paramValue.execute(this.nodes, param.node.id, param.param, this.groups)
      : null;
  }

  // xyflow asks while a link is dragged over a handle: a cycle, a link into the input, … are refused
  canConnect(connection: Link) {
    return canConnectUseCase.execute(this.nodes, this.edges, connection, this.scope);
  }

  // a wire let go over a node's frame (linkOntoNode): in place of what that input had; `keep` — the link whose end
  // was moved there, it goes. One edges write — one step
  linkOntoNode(link: Link, keep?: string) {
    this.writeEdges(withLinkUseCase.execute(this.edges, link, keep));
  }

  // a wire xyflow let go — a new one, or a moved end (`keep` — the link it was moved from, it goes). What it takes
  // from the target and what it seeds, the link itself — one write
  connectLink(link: Link, keep?: string) {
    this.connectLinkUseCase.execute(this.level, link, this.frame, keep);
  }

  // a link end let go into empty space — the link goes
  unlink(edgeId: string) {
    this.unlinkUseCase.execute(this.level, edgeId);
  }

  render() {
    this.rendering = true;
    this.requestId = this.renderFrameUseCase.execute(this.frameGraph);
  }

  // the button: a picture to render and keys that move something
  canExport = $derived(
    this.canRender &&
      !this.uploading &&
      this.exporting === null &&
      animatedParams.execute(this.expanded),
  );

  // the export settings change no picture: frameGraph drops them, no render is sent
  setExportSettings(settings: AnimationExport) {
    this.exportSettings = settings;
  }

  // One cycle of the animation node — its timeline's window — as a gif / mp4, rendered on the server frame by frame,
  // then downloaded. Renders wait until it's done (App), the editor is locked; a render already sent still comes back
  // under its own id
  exportAnimation() {
    const node = this.animationNode;
    if (!this.canExport || !node) return;
    this.stop();
    this.exporting = { frame: 0, frames: node.data.frames };
    this.exportError = null;
    this.exportId = this.socket.renderAnimation(this.graph);
  }

  private async receiveExport(message: ServerMessage) {
    switch (message.type) {
      case "animation-progress":
        this.exporting = { frame: message.frame, frames: message.frames };
        return;
      case "animation-rendered":
        try {
          const response = await fetch(message.url);
          if (!response.ok)
            throw new Error(`GET ${message.url}: ${response.status}`);
          this.downloadFileUseCase.execute(
            await response.blob(),
            extensionOf(message.url),
          );
          this.endExport(null);
        } catch (error) {
          console.error("animation download failed", error);
          this.endExport(t("store.downloadFailed"));
        }
        return;
      case "render-error": {
        console.error("render-animation error", message);
        const node = this.rootNodes.find(
          ({ id }) =>
            id === (message.nodeId && instanceOf(this.graph, message.nodeId)),
        );
        this.endExport(
          node
            ? `${nodeLabel(node, this.groups)}: ${message.message}`
            : message.message,
        );
        return;
      }
      case "rendered":
        return; // never for a render-animation
    }
  }

  private endExport(error: string | null) {
    this.exportId = null;
    this.exporting = null;
    this.exportError = error;
  }

  download() {
    if (this.rendered) this.downloadFileUseCase.execute(this.rendered.blob, "png");
  }

  exportToast() {
    this.exportToastUseCase.execute();
  }

  // input → output, the picture stays
  clearGraph() {
    this.recordHistory(); // an edit still settling stays a step of its own
    this.setFlow(emptyFlow.execute(this.imageId));
    this.stop();
    this.playhead = 0;
    this.replaced++;
    this.recordHistory();
  }

  // true — the graph is replaced, the layout rebuilt; the uploaded picture stays
  async importToast(file: File): Promise<boolean> {
    try {
      const flow = fromToastFile.execute(await file.text(), this.imageId);
      this.recordHistory();
      this.setFlow(flow);
      this.stop();
      this.playhead = 0;
      this.replaced++;
      this.recordHistory();
      this.importError = null;
      return true;
    } catch (error) {
      if (!(error instanceof ToastFileError))
        console.error("toast import failed", error);
      this.importError =
        error instanceof ToastFileError ? error.message : t("store.importFailed");
      return false;
    }
  }

  private receive(message: ServerMessage) {
    if (message.requestId === null)
      return console.error("render-error", message);
    if (message.requestId === this.exportId)
      return void this.receiveExport(message);
    if (message.requestId !== this.requestId) return; // stale — a newer request was sent
    if (
      message.type === "animation-progress" ||
      message.type === "animation-rendered"
    )
      return; // an old export's

    this.rendering = false;
    if (message.type === "rendered") {
      this.renderError = null;
      this.setRendered(base64ToBlob(message.png, "image/png"));
      if (this.playing) this.nextAfterFrame();
      return;
    }

    this.stop();

    // TODO: notify the user (notification toast or something else) — to be designed
    console.error("render-error", message);
    // an issue inside an instance (`<instance>/<inner>`) is shown on the instance
    const nodeId = message.nodeId && instanceOf(this.graph, message.nodeId);
    this.renderError = { message: message.message, ...(nodeId && { nodeId }) };
    // the old picture no longer matches the graph
    this.setRendered(null);
  }

  private setRendered(blob: Blob | null) {
    if (this.rendered) URL.revokeObjectURL(this.rendered.url);
    this.rendered = blob && { blob, url: URL.createObjectURL(blob) };
  }
}

