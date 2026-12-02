import type { AnimationTrack } from "@xtc-toaster/contract";
import type { FlowEdge, FlowNode } from "../../entities";
import { AddTrackUseCase } from "./add-track.use-case";
import { TrackParamUseCase } from "./track-param.use-case";

const addTrack = new AddTrackUseCase();
const trackParam = new TrackParamUseCase();

// TODO: is it use case or repository method?
// a track linked to a param of `source` (the node behind any delays) goes on top of that node's group, so the
// group stays in place; the node has no track yet — on top of everything, as `+ track`
export class AddLinkedTrackUseCase {
  // TODO: пересмотреть композицию — юс-кейс должен работать только с портом
  execute(
    nodes: readonly FlowNode[],
    edges: readonly FlowEdge[],
    nodeId: string,
    tracks: readonly AnimationTrack[],
    source: string,
  ): AnimationTrack[] {
    return addTrack.execute(
      tracks,
      this.getLinkedTrackIndex(nodes, edges, nodeId, tracks, source),
    );
  }

  private getLinkedTrackIndex(
    nodes: readonly FlowNode[],
    edges: readonly FlowEdge[],
    nodeId: string,
    tracks: readonly AnimationTrack[],
    source: string,
  ): number {
    const index = tracks.findIndex(
      // TODO: is it domain method of track domain?
      // TODO: is track - contract domain?
      (track) =>
        trackParam.execute(nodes, edges, nodeId, track.id)?.node.id === source,
    );
    return index === -1 ? 0 : index;
  }
}
