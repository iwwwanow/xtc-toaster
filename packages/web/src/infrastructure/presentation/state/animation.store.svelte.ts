import {
  AddLinkedTrackUseCase,
  CanConnectUseCase,
  ParamBoundsOfUseCase,
  ParamOfUseCase,
  ParamValueUseCase,
  RemoveTrackUseCase,
  RemoveRowEdgesUseCase,
  SeedTrackUseCase,
  type FlowNode,
  type Link,
} from "../../../application";
import type { Session } from "./editor.store.svelte";

const addLinkedTrack = new AddLinkedTrackUseCase();
const canConnectUseCase = new CanConnectUseCase();
const paramBoundsOf = new ParamBoundsOfUseCase();
const paramOf = new ParamOfUseCase();
const paramValue = new ParamValueUseCase();
const removeRowEdges = new RemoveRowEdgesUseCase();
const removeTrackUseCase = new RemoveTrackUseCase();
const seedTrackUseCase = new SeedTrackUseCase();

// The animation node's tracks and the params wired into them: a new track, its first key, a value or a factor that
// seeds the param it is dropped on.
export class AnimationState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }

  constructor(session: Session) {
    this.store = session;
  }

  // a track goes away with its link and keys
  removeTrack(nodeId: string, trackId: string) {
    const node = this.session.graph.animationNode;
    if (node?.id !== nodeId) return;
    this.session.flow.writeEdges(removeRowEdges.execute(this.session.flow.edges, nodeId, trackId));
    this.session.edits.setNodeData(nodeId, {
      ...node.data,
      tracks: removeTrackUseCase.execute(node.data.tracks, trackId),
    });
  }

  // a param linked into an empty track: the first key, at the playhead with the param's value
  seedTrack({ source, sourceHandle, target, targetHandle }: Link) {
    const node = this.session.graph.animationNode;
    if (node?.id !== target || !sourceHandle || !targetHandle) return;
    const param = paramOf.execute(this.session.flow.nodes, this.session.flow.edges, source, sourceHandle);
    const value =
      param && paramValue.execute(this.session.flow.nodes, param.node.id, param.param, this.session.flow.groups);
    if (value !== null)
      this.session.edits.setNodeData(target, {
        ...node.data,
        tracks: seedTrackUseCase.execute(
          node.data.tracks,
          targetHandle,
          this.session.playback.frame,
          value,
        ),
      });
  }

  // a param wired into a value or a factor nothing is wired into yet: it takes the param's number (a factor — where it
  // sits in the param's range) — the picture doesn't jump (like a track's first key). Through a delay — the param behind it
  seedValue({ source, sourceHandle, target }: Link) {
    const node = this.session.flow.nodes.find(({ id }) => id === target);
    if ((node?.type !== "value" && node?.type !== "factor") || !sourceHandle)
      return;
    if (this.session.flow.edges.some((edge) => edge.target === target && edge.sourceHandle))
      return;
    const param = paramOf.execute(this.session.flow.nodes, this.session.flow.edges, source, sourceHandle);
    const value =
      param && paramValue.execute(this.session.flow.nodes, param.node.id, param.param, this.session.flow.groups);
    if (value === null) return;
    if (node.type === "value") return this.session.edits.setNodeData(target, { value });
    const bounds = paramBoundsOf.execute(this.session.flow.groups, param!.node, param!.param);
    if (bounds)
      this.session.edits.setNodeData(target, {
        factor: (value - bounds.min) / (bounds.max - bounds.min),
      });
  }

  // A param's wire dropped on `+ track` (09.11): a new track on top, linked to that param, with its first key.
  // A param that drives a track already makes none — a second track would take its link and strand the first
  // one's keys (dropped on a track's handle, the link does move: that is asked for). Two steps: the track, then —
  // once its handle is measured (`linkTrack`) — the link; a link before its handle is drawn nowhere (xyflow #008)
  addLinkedTrack(source: string, sourceHandle: string): Link | null {
    const node = this.session.graph.animationNode;
    if (!node || this.session.graph.animationLocked || this.session.flow.openGroup) return null;
    if (
      this.session.flow.edges.some(
        (edge) =>
          edge.target === node.id &&
          edge.source === source &&
          edge.sourceHandle === sourceHandle,
      )
    )
      return null;
    const tracks = addLinkedTrack.execute(
      this.session.flow.nodes,
      this.session.flow.edges,
      node.id,
      node.data.tracks,
      paramOf.execute(this.session.flow.nodes, this.session.flow.edges, source, sourceHandle)?.node.id ?? source,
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
    const nodes = this.session.flow.nodes.map((n) =>
      n.id === node.id
        ? ({ ...n, data: { ...node.data, tracks } } as FlowNode)
        : n,
    );
    if (!canConnectUseCase.execute(nodes, this.session.flow.edges, link, this.session.flow.scope)) return null;
    this.session.flow.writeNodes(nodes);
    return link;
  }

  linkTrack(link: Link) {
    if (!this.session.edits.canConnect(link)) return;
    const { source, sourceHandle, target, targetHandle } = link;
    this.session.flow.writeEdges([
      ...this.session.flow.edges,
      {
        id: `xy-edge__${source}${sourceHandle}-${target}${targetHandle}`,
        ...link,
      },
    ]);
    this.seedTrack(link);
  }
}
