import type { Edge } from "@xyflow/svelte";
import type { AnimationTrack } from "@xtc-toaster/contract";
import {
  TrackParamUseCase,
  type FlowGroup,
  type FlowNode,
} from "../../../application";
import { nodeLabel, paramRowLabel } from "./labels.hook";

// Tracks grouped by the node they animate, as blender's channel groups: a group per source node, in the order
// of its first track; tracks inside in their own order. Unlinked tracks — a group of their own, on top (where
// `+ track` puts a new one). A group is named by its node's label (a group's instance — the group's name), numbered
// when the label repeats (`corners 2`);
// a row by its param (`x`, through a delay `x +3`, an instance's — what it exposes, `rotate.angle`). A track behind a delay goes to the group of the param's node.
// Derived from the links — nothing of it is in the toast
export const UNLINKED_GROUP = "unlinked";
export type TrackRow = { track: AnimationTrack; index: number; name: string };
export type TrackGroup = { id: string; name: string; rows: TrackRow[] };

const trackParam = new TrackParamUseCase();

export const trackGroups = (
  nodes: readonly FlowNode[],
  edges: readonly Edge[],
  nodeId: string,
  tracks: readonly AnimationTrack[],
  definitions: readonly FlowGroup[] = [],
): TrackGroup[] => {
  const groups = new Map<string, { label: string | null; rows: TrackRow[] }>();
  tracks.forEach((track, index) => {
    const param = trackParam.execute(nodes, edges, nodeId, track.id);
    const id = param ? param.node.id : UNLINKED_GROUP;
    const name = param
      ? paramRowLabel(param, definitions)
      : track.id.replaceAll("-", " ");
    const group = groups.get(id) ?? {
      label: param ? nodeLabel(param.node, definitions) : null,
      rows: [],
    };
    group.rows.push({ track, index, name });
    groups.set(id, group);
  });
  const labelCount = new Map<string, number>();
  for (const { label } of groups.values())
    if (label) labelCount.set(label, (labelCount.get(label) ?? 0) + 1);
  const seen = new Map<string, number>();
  const named = [...groups].map(([id, { label, rows }]): TrackGroup => {
    if (!label) return { id, name: UNLINKED_GROUP, rows };
    const n = (seen.get(label) ?? 0) + 1;
    seen.set(label, n);
    return {
      id,
      name: labelCount.get(label)! > 1 ? `${label} ${n}` : label,
      rows,
    };
  });
  return [
    ...named.filter(({ id }) => id === UNLINKED_GROUP),
    ...named.filter(({ id }) => id !== UNLINKED_GROUP),
  ];
};

// a group's summary row: one diamond per frame some track of the group has a key on
export const groupKeyFrames = (group: TrackGroup): number[] =>
  [
    ...new Set(
      group.rows.flatMap(({ track }) => track.keys.map(({ frame }) => frame)),
    ),
  ].toSorted((a, b) => a - b);
