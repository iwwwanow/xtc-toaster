import type { FlowNode } from "./use-cases/graph";
import { trackParam } from "./use-cases/animation";
import type { Edge } from "@xyflow/svelte";
import type { AnimationTrack } from "@xtc-toaster/contract";

// TODO: is it use case or repository method?
// where a track linked to a param of `source` (the node behind any delays) goes: on top of that node's group, so the
// group stays in place; the node has no track yet — on top of everything, as `+ track`
export class GetLinkedTrackIndexUseCase {
  execute(
    nodes: readonly FlowNode[],
    edges: readonly Edge[],
    nodeId: string,
    tracks: readonly AnimationTrack[],
    source: string,
  ): number {
    const index = tracks.findIndex(
      // TODO: is it domain method of track domain?
      // TODO: is track - contract domain?
      (track) => trackParam(nodes, edges, nodeId, track.id)?.node.id === source,
    );
    return index === -1 ? 0 : index;
  }
}
