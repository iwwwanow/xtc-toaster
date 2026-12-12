import { behindDelays, exposedEnd, exposedParams as wiredParams } from "@xtc-toaster/contract";
import type { GroupDefinition, GroupParam, ParamBounds } from "@xtc-toaster/contract";
import type { FlowGroup } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";

// An exposed param as an instance shows it: the group input's row (`id`), what is wired into it (`node`, `param` — a
// node's param, a delay's row, an inner instance's row), the param behind any delays (`behind` — the node, the param
// and the frames it plays later), and where it ends (the contract's exposedEnd): the plain node's type and param, the
// ids down to it, the bounds and the value it has there. The row's name is the presentation's (labels.hook.ts)
export type Exposed = GroupParam & {
  behind: { node: string; param: string; shift: number };
  type: string;
  endParam: string;
  path: string[];
  bounds: ParamBounds;
  value: number;
};

// the definitions as the contract takes them (xyflow's null handles dropped), once per groups array
const definitionsCache = new WeakMap<readonly FlowGroup[], GroupDefinition[]>();
const definitionsOf = (groups: readonly FlowGroup[]): GroupDefinition[] => {
  let definitions = definitionsCache.get(groups);
  if (!definitions) {
    definitions = groups.map(({ id, name, nodes, edges }) => ({
      id,
      name,
      ...FlowMapper.toLevel(nodes, edges),
    }));
    definitionsCache.set(groups, definitions);
  }
  return definitions;
};

export class ExposedParamsUseCase {
  execute(
    groups: readonly FlowGroup[],
    group: FlowGroup | undefined,
  ): Exposed[] {
    if (!group) return [];
    const definitions = definitionsOf(groups);
    const definition = definitions.find(({ id }) => id === group.id);
    if (!definition) return [];
    return wiredParams(definition).flatMap((param) => {
      const end = exposedEnd(definitions, definition, param.id);
      const behind = behindDelays(definition, param.node, param.param);
      const node =
        behind && group.nodes.find(({ id }) => id === behind.node.id);
      if (!end || !behind || !node) return [];
      return [
        {
          ...param,
          behind: {
            node: behind.node.id,
            param: behind.param,
            shift: behind.shift,
          },
          type: end.node.type,
          endParam: end.param,
          path: end.path,
          bounds: end.bounds,
          value: end.value,
        },
      ];
    });
  }
}
