import type { XYPosition } from "@xyflow/svelte";
import {
  CanConnectUseCase,
  ConnectLinkUseCase,
  CreateInstanceUseCase,
  CreateNodeUseCase,
  DeleteNodesUseCase,
  InsertOnLinkUseCase,
  LeaveCopiesBehindUseCase,
  MoveNodesUseCase,
  RemoveLayerUseCase,
  RemoveRowEdgesUseCase,
  UnlinkUseCase,
  WithLinkUseCase,
} from "web/application";
import type {
  FlowEdge,
  FlowNode,
  FlowNodeOf,
  FlowPosition,
  Link,
  MenuNodeType,
} from "web/application";
import { itemGroup } from "../hooks";
import type { MenuItem } from "../hooks";
import type { Session } from "./editor.store.svelte";

const insertOnLinkUseCase = new InsertOnLinkUseCase();
const removeLayerUseCase = new RemoveLayerUseCase();
const removeRowEdges = new RemoveRowEdgesUseCase();
const withLinkUseCase = new WithLinkUseCase();
const canConnectUseCase = new CanConnectUseCase();

// The edits of the level on screen: a node from the menu, a param, a drag or a link — each one write through a use
// case, one history step.
export class EditsState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }
  private readonly moveNodesUseCase: MoveNodesUseCase;
  private readonly deleteNodesUseCase: DeleteNodesUseCase;
  private readonly unlinkUseCase: UnlinkUseCase;
  private readonly connectLinkUseCase: ConnectLinkUseCase;
  private readonly leaveCopiesBehindUseCase: LeaveCopiesBehindUseCase;
  private readonly createInstance: CreateInstanceUseCase;
  private readonly createNode: CreateNodeUseCase;

  constructor(session: Session) {
    this.store = session;
    this.moveNodesUseCase = new MoveNodesUseCase(session.repository);
    this.deleteNodesUseCase = new DeleteNodesUseCase(session.repository);
    this.unlinkUseCase = new UnlinkUseCase(session.repository);
    this.connectLinkUseCase = new ConnectLinkUseCase(session.repository);
    this.leaveCopiesBehindUseCase = new LeaveCopiesBehindUseCase(
      session.idPort,
    );
    this.createInstance = new CreateInstanceUseCase(session.idPort);
    this.createNode = new CreateNodeUseCase(session.idPort);
  }

  // a node from the left menu, dropped at a flow position — unlinked until the user links it, or dropped onto a
  // link — into it; one step either way
  addNode(item: MenuItem, position: XYPosition, link?: string | null) {
    const node = this.menuNode(item, position);
    if (!node) return;
    this.session.flow.writeNodes([...this.session.flow.nodes, node]);
    if (link) this.insertOnLink(node.id, link);
  }

  // what a menu item makes: a node of that type, or an instance of that group. None: a second animation node (one per
  // graph, at the root), an animation inside a group, a group into itself or one it holds (canNest), a group that's gone
  private menuNode(item: MenuItem, position: XYPosition): FlowNode | null {
    const group = itemGroup(item);
    if (group !== null)
      return this.session.groupStore.canNest(group) && this.session.flow.groups.some(({ id }) => id === group)
        ? this.createInstance.execute(group, position)
        : null;
    if (item === "animation" && (this.session.graph.animationNode || this.session.flow.openGroup))
      return null;
    return this.createNode.execute(item as MenuNodeType, position);
  }

  // a node dragged onto a link and let go goes into it: A → node → B. A value onto a param link takes the param's
  // number, as one wired in by hand (seedValue) — the field shows it, an unkeyed track changes nothing
  insertOnLink(nodeId: string, edgeId: string) {
    const link = this.session.flow.edges.find(({ id }) => id === edgeId);
    const edges = insertOnLinkUseCase.execute(
      this.session.flow.nodes,
      this.session.flow.edges,
      nodeId,
      edgeId,
      this.session.flow.scope,
    );
    if (!edges) return;
    if (link?.sourceHandle)
      this.session.animation.seedValue({
        source: link.source,
        sourceHandle: link.sourceHandle,
        target: nodeId,
      });
    this.session.flow.writeEdges(edges);
  }

  // deletions xyflow made: the nodes go with their links, their sources linked on to what they fed (keepChain) —
  // A → node → B becomes A → B; the links alone — they just go. The deleted nodes leave the selection; one step
  remove(removed: { nodes: readonly string[]; edges: readonly FlowEdge[] }) {
    this.deleteNodesUseCase.execute(this.session.flow.level, removed);
    this.session.flow.forgetSelection(removed.nodes);
  }

  // Alt + drag: copies left where the dragged nodes stood, with their links; the dragged ones go on as the copies
  leaveCopiesBehind(dragged: string[]) {
    const result = this.leaveCopiesBehindUseCase.execute(
      this.session.flow.nodes,
      this.session.flow.edges,
      dragged,
    );
    if (!result) return;
    this.session.flow.writeLevel(result.nodes, result.edges);
  }

  // a link the node may go into — asked on every move of a drag; a menu item — one still in the menu
  canInsertOnLink(node: string | MenuItem, edgeId: string) {
    if (node === this.session.flow.menuDrag) {
      const created = this.menuNode(node, { x: 0, y: 0 });
      return (
        created !== null &&
        insertOnLinkUseCase.execute(
          [...this.session.flow.nodes, created],
          this.session.flow.edges,
          created.id,
          edgeId,
          this.session.flow.scope,
        ) !== null
      );
    }
    return (
      insertOnLinkUseCase.execute(
        this.session.flow.nodes,
        this.session.flow.edges,
        node,
        edgeId,
        this.session.flow.scope,
      ) !== null
    );
  }

  // a param change is a graph change → App sends a new render
  setNodeData(id: string, data: FlowNode["data"]) {
    this.session.flow.writeNodes(
      this.session.flow.nodes.map((node) =>
        node.id === id ? ({ ...node, data } as FlowNode) : node,
      ),
    );
  }

  // where a drag let the nodes go — xyflow's payload holds every node of the gesture, already at its final position.
  // Nothing is written while the gesture runs: a write would put the nodes back where they stood
  moveNodes(moved: readonly { id: string; position: FlowPosition }[]) {
    this.moveNodesUseCase.execute(this.session.flow.level, moved);
  }

  // a layers row goes away with its link
  removeLayerRow(nodeId: string, layerId: string) {
    const node = this.session.flow.nodes.find(
      (node): node is FlowNodeOf<"layers"> =>
        node.id === nodeId && node.type === "layers",
    );
    if (!node) return;
    this.session.flow.writeEdges(removeRowEdges.execute(this.session.flow.edges, nodeId, layerId));
    this.setNodeData(nodeId, {
      layers: removeLayerUseCase.execute(node.data.layers, layerId),
    });
  }

  // xyflow asks while a link is dragged over a handle: a cycle, a link into the input, … are refused
  canConnect(connection: Link) {
    return canConnectUseCase.execute(
      this.session.flow.nodes,
      this.session.flow.edges,
      connection,
      this.session.flow.scope,
    );
  }

  // a wire let go over a node's frame (linkOntoNode): in place of what that input had; `keep` — the link whose end
  // was moved there, it goes. One edges write — one step
  linkOntoNode(link: Link, keep?: string) {
    this.session.flow.writeEdges(withLinkUseCase.execute(this.session.flow.edges, link, keep));
  }

  // a wire xyflow let go — a new one, or a moved end (`keep` — the link it was moved from, it goes). What it takes
  // from the target and what it seeds, the link itself — one write
  connectLink(link: Link, keep?: string) {
    this.connectLinkUseCase.execute(this.session.flow.level, link, this.session.playback.frame, keep);
  }

  // a link end let go into empty space — the link goes
  unlink(edgeId: string) {
    this.unlinkUseCase.execute(this.session.flow.level, edgeId);
  }
}
