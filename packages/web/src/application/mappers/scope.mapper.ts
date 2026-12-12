import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";
import type { Flow, Level } from "../entities";
import { FlowMapper } from "./flow.mapper";

// The level on screen — the root or a group's inside — put back into the whole toast, so validateGraph judges an
// edit there with everything it touches: an edit at the root with the groups its instances use, one inside a group
// with the root and every instance of it. `root` — a toast with no groups, the level is all of it
export type Scope = (level: Level) => ToastGraph;

export class ScopeMapper {
  // a toast with no groups: the level is all of it
  static readonly root: Scope = ({ nodes, edges }) => ({ version: TOAST_GRAPH_VERSION, nodes, edges });

  // the scope of a level in a flow: `group` — the inside of that definition, null — the root
  static of(flow: Pick<Flow, "nodes" | "edges" | "groups">, group: string | null): Scope {
    const others = (flow.groups ?? []).filter(({ id }) => id !== group);
    const root = FlowMapper.toLevel(flow.nodes, flow.edges);
    const definitions = others.map(FlowMapper.toDefinition);
    const opened = flow.groups?.find(({ id }) => id === group);
    if (!opened)
      return (level) => ({
        version: TOAST_GRAPH_VERSION,
        ...level,
        ...(definitions.length > 0 ? { groups: definitions } : {}),
      });
    const { id, name } = opened;
    return (level) => ({ version: TOAST_GRAPH_VERSION, ...root, groups: [...definitions, { id, name, ...level }] });
  }
}
