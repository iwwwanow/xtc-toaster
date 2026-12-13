import type { XYPosition } from "@xyflow/svelte";
import type {
  AnimationExport,
  AnimationFormat,
} from "@xtc-toaster/contract";
import type {
  EditorRepository,
  FileDownloadPort,
  FlowEdge,
  FlowGroup,
  FlowNode,
  FlowPosition,
  HistoryRepository,
  IdPort,
  ImageUploadPort,
  Link,
  Message,
  PersistRepository,
  RenderSocketPort,
  ServerConfigPort,
} from "web/application";
import type { AppConfig } from "../../../config";
import type { MenuItem } from "../hooks";
import { FlowState } from "./flow.store.svelte";
import { GraphState } from "./graph.store.svelte";
import { HistoryState } from "./history.store.svelte";
import { PlaybackState } from "./playback.store.svelte";
import { RenderState } from "./render.store.svelte";
import { ExportState } from "./export.store.svelte";
import { IoState } from "./io.store.svelte";
import { GroupsState } from "./groups.store.svelte";
import { EditsState } from "./edits.store.svelte";
import { AnimationState } from "./animation.store.svelte";
import { LimitsState } from "./limits.store.svelte";
import type { LevelSelection } from "./flow-view.util";

// what the store is built with — composed in composition/presentation.module.ts: the editor's repositories and the ports of the server
// and the browser
export type SessionDependencies = {
  repository: EditorRepository;
  history: HistoryRepository;
  persist: PersistRepository;
  upload: ImageUploadPort;
  socket: RenderSocketPort;
  download: FileDownloadPort;
  // the caps the server runs with, read once at start (GET /api/config)
  serverConfig: ServerConfigPort;
  // new ids of the nodes, groups and links the editor makes
  id: IdPort;
  // read once in src/config.ts, passed down from the entrypoint
  config: AppConfig;
};

type SelectionSizes = ReadonlyMap<string, { width?: number; height?: number }>;
type Removed = { nodes: readonly string[]; edges: readonly FlowEdge[] };
type Moved = readonly { id: string; position: FlowPosition }[];

// The view model: the UI state of the editor on top of its repositories. One instance per page —
// composition/presentation.module.ts builds it, the tree gets it as a prop down to Editor, and Editor hands it down as
// context (editor.context.ts).
//
// A facade: the UI speaks to this one object, the state itself lives in the sub-stores by responsibility — the flow on
// screen, the graph it means, the playhead, the socket and the last render, the export, the files, groups, edits, the
// undo history. A sub-store reaches the others through this object; the forwarding getters below keep the api flat.
export class Session {
  // the release tag (bottom-left) and the dev-only `?menu` link (left menu) — from the config the entrypoint loaded
  readonly appVersion: string;
  readonly menuHref: string | undefined;

  // the dependencies a sub-store wires its use cases with; the ui does not touch them
  readonly repository: EditorRepository;
  readonly history: HistoryRepository;
  readonly socket: RenderSocketPort;
  readonly persist: PersistRepository;
  readonly uploadPort: ImageUploadPort;
  readonly downloadPort: FileDownloadPort;
  readonly idPort: IdPort;
  readonly serverConfigPort: ServerConfigPort;

  readonly flow: FlowState;
  readonly graph: GraphState;
  readonly historyStore: HistoryState;
  readonly playback: PlaybackState;
  readonly renderStore: RenderState;
  readonly export: ExportState;
  readonly io: IoState;
  readonly groupStore: GroupsState;
  readonly edits: EditsState;
  readonly animation: AnimationState;
  readonly limits: LimitsState;

  constructor({
    repository,
    history,
    persist,
    upload,
    socket,
    download,
    id,
    serverConfig,
    config,
  }: SessionDependencies) {
    this.repository = repository;
    this.history = history;
    this.socket = socket;
    this.persist = persist;
    this.uploadPort = upload;
    this.downloadPort = download;
    this.idPort = id;
    this.serverConfigPort = serverConfig;
    this.appVersion = config.appVersion;
    this.menuHref = config.debugToastsUrl ? "/?menu" : undefined;

    this.flow = new FlowState(this);
    this.graph = new GraphState(this);
    this.historyStore = new HistoryState(this);
    this.playback = new PlaybackState(this);
    this.renderStore = new RenderState(this);
    this.export = new ExportState(this);
    this.io = new IoState(this);
    this.groupStore = new GroupsState(this);
    this.edits = new EditsState(this);
    this.animation = new AnimationState(this);
    this.limits = new LimitsState(this);
  }

  // ── the flow on screen (flow.store) ─────────────────────────────────────────────────────────────────────────────
  get nodes() {
    return this.flow.nodes;
  }
  get edges() {
    return this.flow.edges;
  }
  get flowNodes() {
    return this.flow.flowNodes;
  }
  get flowEdges() {
    return this.flow.flowEdges;
  }
  get openPath() {
    return this.flow.openPath;
  }
  get openGroup() {
    return this.flow.openGroup;
  }
  get selectedNodes() {
    return this.flow.selectedNodes;
  }
  get scope() {
    return this.flow.scope;
  }
  get dragging() {
    return this.flow.dragging;
  }
  set dragging(dragging: boolean) {
    this.flow.dragging = dragging;
  }
  get dropLink() {
    return this.flow.dropLink;
  }
  set dropLink(dropLink: string | null) {
    this.flow.dropLink = dropLink;
  }
  get dropNode() {
    return this.flow.dropNode;
  }
  set dropNode(dropNode: { node: string; link: Link } | null) {
    this.flow.dropNode = dropNode;
  }
  get menuDrag() {
    return this.flow.menuDrag;
  }
  set menuDrag(menuDrag: MenuItem | null) {
    this.flow.menuDrag = menuDrag;
  }
  select(selection: LevelSelection) {
    this.flow.select(selection);
  }
  openView(group: string | null) {
    this.flow.openView(group);
  }
  snapshot() {
    return this.flow.snapshot();
  }
  get groups(): FlowGroup[] {
    return this.flow.groups;
  }

  // ── the graph (graph.store) ─────────────────────────────────────────────────────────────────────────────────────
  get imageId() {
    return this.graph.imageId;
  }
  get animationNode() {
    return this.graph.animationNode;
  }
  get graphKey() {
    return this.graph.graphKey;
  }
  get animationLocked() {
    return this.graph.animationLocked;
  }
  animatedValue(nodeId: string, param: string) {
    return this.graph.animatedValue(nodeId, param);
  }
  driverOf(nodeId: string, param: string): "value" | "factor" | null {
    return this.graph.driverOf(nodeId, param);
  }
  trackParamValue(nodeId: string, trackId: string) {
    return this.graph.trackParamValue(nodeId, trackId);
  }

  // ── the playhead (playback.store) ───────────────────────────────────────────────────────────────────────────────
  get frame() {
    return this.playback.frame;
  }
  get playing() {
    return this.playback.playing;
  }
  setPlayhead(frame: number) {
    this.playback.setPlayhead(frame);
  }
  togglePlay() {
    this.playback.togglePlay();
  }
  stop() {
    this.playback.stop();
  }

  // ── the socket and the last render (render.store) ───────────────────────────────────────────────────────────────
  get connected() {
    return this.renderStore.connected;
  }
  get serverUnavailable() {
    return this.renderStore.serverUnavailable;
  }
  get rendering() {
    return this.renderStore.rendering;
  }
  get rendered() {
    return this.renderStore.rendered;
  }
  get renderError() {
    return this.renderStore.renderError;
  }
  get locked() {
    return this.renderStore.locked;
  }
  get canRender() {
    return this.renderStore.canRender;
  }
  connect() {
    this.renderStore.connect();
  }
  render() {
    this.renderStore.render();
  }

  // ── the server's caps (limits.store) ───────────────────────────────────────────────────────────────────────────
  get renderMaxLayers() {
    return this.limits.renderMaxLayers;
  }
  get layerCount() {
    return this.limits.layerCount;
  }
  get canAddLayer() {
    return this.limits.canAddLayer;
  }
  get addLayerTitle() {
    return this.limits.addLayerTitle;
  }
  loadLimits() {
    return this.limits.load();
  }

  // ── the export (export.store) ───────────────────────────────────────────────────────────────────────────────────
  get exportSettings(): AnimationExport {
    return this.export.exportSettings;
  }
  set exportSettings(settings: AnimationExport) {
    this.export.exportSettings = settings;
  }
  get exportFormat(): AnimationFormat {
    return this.export.exportFormat;
  }
  get exporting() {
    return this.export.exporting;
  }
  get exportError() {
    return this.export.exportError;
  }
  get canExport() {
    return this.export.canExport;
  }
  setExportSettings(settings: AnimationExport) {
    this.export.setExportSettings(settings);
  }
  exportAnimation() {
    this.export.exportAnimation();
  }
  download() {
    this.export.downloadPng();
  }
  exportToast() {
    this.export.exportToast();
  }

  // ── the files (io.store) ────────────────────────────────────────────────────────────────────────────────────────
  get uploading() {
    return this.io.uploading;
  }
  get uploadError() {
    return this.io.uploadError;
  }
  get importError() {
    return this.io.importError;
  }
  set importError(importError: string | null) {
    this.io.importError = importError;
  }
  get replaced() {
    return this.io.replaced;
  }
  save() {
    this.io.save();
  }
  upload(file: File) {
    return this.io.upload(file);
  }
  clearGraph() {
    this.io.clearGraph();
  }
  importToast(file: File) {
    return this.io.importToast(file);
  }

  // ── the history (history.store) ────────────────────────────────────────────────────────────────────────────────
  get canUndo() {
    return this.historyStore.canUndo;
  }
  get canRedo() {
    return this.historyStore.canRedo;
  }
  restartHistory() {
    this.historyStore.restartHistory();
  }
  amendHistory() {
    this.historyStore.amendHistory();
  }
  recordHistory() {
    this.historyStore.recordHistory();
  }
  undo() {
    this.historyStore.undo();
  }
  redo() {
    this.historyStore.redo();
  }

  // ── groups (groups.store) ──────────────────────────────────────────────────────────────────────────────────────
  get groupError() {
    return this.groupStore.groupError;
  }
  set groupError(groupError: Message | null) {
    this.groupStore.groupError = groupError;
  }
  groupSelected(selected: readonly string[], sizes?: SelectionSizes) {
    this.groupStore.groupSelected(selected, sizes);
  }
  ungroup(instance: string) {
    this.groupStore.ungroup(instance);
  }
  instancesOf(group: string) {
    return this.groupStore.instancesOf(group);
  }
  canNest(group: string) {
    return this.groupStore.canNest(group);
  }
  renameGroup(id: string, name: string) {
    this.groupStore.renameGroup(id, name);
  }
  removeGroup(id: string) {
    this.groupStore.removeGroup(id);
  }

  // ── edits (edits.store) ────────────────────────────────────────────────────────────────────────────────────────
  addNode(item: MenuItem, position: XYPosition, link?: string | null) {
    this.edits.addNode(item, position, link);
  }
  insertOnLink(nodeId: string, edgeId: string) {
    this.edits.insertOnLink(nodeId, edgeId);
  }
  remove(removed: Removed) {
    this.edits.remove(removed);
  }
  leaveCopiesBehind(dragged: string[]) {
    this.edits.leaveCopiesBehind(dragged);
  }
  canInsertOnLink(node: string | MenuItem, edgeId: string) {
    return this.edits.canInsertOnLink(node, edgeId);
  }
  setNodeData(id: string, data: FlowNode["data"]) {
    this.edits.setNodeData(id, data);
  }
  moveNodes(moved: Moved) {
    this.edits.moveNodes(moved);
  }
  removeLayerRow(nodeId: string, layerId: string) {
    this.edits.removeLayerRow(nodeId, layerId);
  }
  canConnect(connection: Link) {
    return this.edits.canConnect(connection);
  }
  linkOntoNode(link: Link, keep?: string) {
    this.edits.linkOntoNode(link, keep);
  }
  connectLink(link: Link, keep?: string) {
    this.edits.connectLink(link, keep);
  }
  unlink(edgeId: string) {
    this.edits.unlink(edgeId);
  }

  // ── the animation node's tracks (animation.store) ──────────────────────────────────────────────────────────────
  removeTrack(nodeId: string, trackId: string) {
    this.animation.removeTrack(nodeId, trackId);
  }
  seedTrack(link: Link) {
    this.animation.seedTrack(link);
  }
  seedValue(link: Link) {
    this.animation.seedValue(link);
  }
  addLinkedTrack(source: string, sourceHandle: string) {
    return this.animation.addLinkedTrack(source, sourceHandle);
  }
  linkTrack(link: Link) {
    this.animation.linkTrack(link);
  }
}
