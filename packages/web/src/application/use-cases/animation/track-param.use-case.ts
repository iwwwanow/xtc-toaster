import type { Edge } from "@xyflow/svelte";
import type { FlowNode } from "../graph";
import { ParamOfUseCase, type ParamOf } from "./param-of.use-case";
import { TrackLinkUseCase } from "./track-link.use-case";

const paramOf = new ParamOfUseCase();
const trackLink = new TrackLinkUseCase();

// TODO: is it track-domain (or contract) repository method?
// the param a track drives, through any delays
export class TrackParamUseCase {
  // TODO: пересмотреть композицию — юс-кейс должен работать только с портом
  execute(
    nodes: readonly FlowNode[],
    edges: readonly Edge[],
    nodeId: string,
    trackId: string,
  ): ParamOf | null {
    const link = trackLink.execute(edges, nodeId, trackId);
    return link
      ? paramOf.execute(nodes, edges, link.source, link.sourceHandle)
      : null;
  }
}
