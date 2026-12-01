import type { Edge } from "@xyflow/svelte";
import type { FlowNode } from "../graph";

// The param behind a param output — itself, or through the delays on the way back: its node, name and the frames
// the delays shift it by (contract's paramSources over the flow). Null — a delay row nothing is wired into
export type ParamOf = { node: FlowNode; param: string; shift: number };

export class ParamOfUseCase {
  execute(
    nodes: readonly FlowNode[],
    edges: readonly Edge[],
    source: string,
    sourceHandle: string | null | undefined,
  ): ParamOf | null {
    let shift = 0;
    // bounded: a loop of delays is refused (canConnect), an unchecked one mustn't hang
    for (let step = 0; sourceHandle && step <= nodes.length; step++) {
      const node = nodes.find(({ id }) => id === source);
      if (!node) return null;
      if (node.type !== "delay") return { node, param: sourceHandle, shift };
      shift += node.data.frames;
      const row = sourceHandle;
      const link = edges.find(
        ({ target, targetHandle }) =>
          target === node.id && targetHandle === row,
      );
      if (!link) return null;
      ({ source, sourceHandle } = link);
    }
    return null;
  }
}
