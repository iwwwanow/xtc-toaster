import type { FlowEdge, Link } from "../../entities";

// Drops the link already in the connection's target handle (a node's input, a layers row, a track) and, for a param
// link, the one that param already has (one track per param) — a new one replaces it, like blender; `keep` — the
// link being moved there, it stays. The links left
export class WithoutTakenUseCase {
  execute(edges: FlowEdge[], { source, sourceHandle, target, targetHandle }: Link, keep?: string): FlowEdge[] {
    return edges.filter((edge) => {
      if (edge.id === keep) return true;
      // a param into an unnamed input is a param into a value or a factor — its one input takes any number of them
      const shared = sourceHandle && !targetHandle;
      if (!shared && edge.target === target && (edge.targetHandle ?? null) === (targetHandle ?? null)) return false;
      return !(sourceHandle && edge.source === source && edge.sourceHandle === sourceHandle);
    });
  }
}
