import {
  levelIn,
  withLevel,
  type FlowEdge,
  type FlowGroup,
  type FlowNode,
  type FlowNodeOf,
  type Link,
} from "../../entities";
import type { EditorRepository } from "../../repositories";
import { ParamOfUseCase } from "../animation/param-of.use-case";
import { ParamValueUseCase } from "../animation/param-value.use-case";
import { SeedTrackUseCase } from "../animation/seed-track.use-case";
import { ParamBoundsOfUseCase } from "../groups/param-bounds-of.use-case";
import { linkId } from "../../shared/link.util";
import { WithoutTakenUseCase } from "./without-taken.use-case";

// A wire let go — a new link, or a link end moved (`keep` — the link it was moved from). What the link takes from its
// target and what it seeds are applied in one write: between two writes a one-way prop would rewrite the level without
// the new link.
// - It replaces the link already there (a node's input, a layers row, a track), like blender.
// - A param linked into an empty track makes its first key, at the playhead with the param's value.
// - A param wired into a value or a factor nothing is wired into yet takes the param's number (a factor — where it sits
//   in the param's range), as one wired in by hand: the picture doesn't jump. Through a delay — the param behind it.
export class ConnectLinkUseCase {
  private readonly withoutTaken = new WithoutTakenUseCase();
  private readonly paramOf = new ParamOfUseCase();
  private readonly paramValue = new ParamValueUseCase();
  private readonly seedTrack = new SeedTrackUseCase();
  private readonly paramBoundsOf = new ParamBoundsOfUseCase();

  constructor(private readonly repository: EditorRepository) {}

  execute(
    level: string | null,
    link: Link,
    frame: number,
    keep?: string,
  ): void {
    const flow = this.repository.flow;
    const { nodes, edges } = levelIn(flow, level);
    // what is left of the links once the taken ones go — the param behind the wire is read off them, as it was wired
    const kept = this.withoutTaken
      .execute(edges, link, keep)
      .filter(({ id }) => id !== keep);
    const seeded = this.seeded(nodes, kept, flow.groups, link, frame);
    const next: FlowEdge[] = [...kept, { id: linkId(link), ...link }];
    this.repository.write(withLevel(flow, level, seeded, next));
  }

  private seeded(
    nodes: readonly FlowNode[],
    edges: readonly FlowEdge[],
    groups: readonly FlowGroup[],
    { source, sourceHandle, target, targetHandle }: Link,
    frame: number,
  ): FlowNode[] {
    const update = (id: string, data: FlowNode["data"]) =>
      nodes.map((node) =>
        node.id === id ? ({ ...node, data } as FlowNode) : node,
      );
    const animation = nodes.find(
      (node): node is FlowNodeOf<"animation"> => node.type === "animation",
    );
    if (animation?.id === target && sourceHandle && targetHandle) {
      const param = this.paramOf.execute(nodes, edges, source, sourceHandle);
      const value =
        param &&
        this.paramValue.execute(nodes, param.node.id, param.param, groups);
      if (value === null) return [...nodes];
      return update(animation.id, {
        ...animation.data,
        tracks: this.seedTrack.execute(
          animation.data.tracks,
          targetHandle,
          frame,
          value,
        ),
      });
    }
    const node = nodes.find(({ id }) => id === target);
    if ((node?.type !== "value" && node?.type !== "factor") || !sourceHandle)
      return [...nodes];
    // its one input takes any number of params — a second wire changes nothing
    if (edges.some((edge) => edge.target === target && edge.sourceHandle))
      return [...nodes];
    const param = this.paramOf.execute(nodes, edges, source, sourceHandle);
    const value =
      param && this.paramValue.execute(nodes, param.node.id, param.param, groups);
    if (value === null) return [...nodes];
    if (node.type === "value") return update(node.id, { value });
    const bounds =
      param && this.paramBoundsOf.execute(groups, param.node, param.param);
    if (!bounds) return [...nodes];
    return update(node.id, {
      factor: (value - bounds.min) / (bounds.max - bounds.min),
    });
  }
}
