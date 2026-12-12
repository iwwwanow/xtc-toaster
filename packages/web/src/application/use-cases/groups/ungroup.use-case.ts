import { expandGroups } from "@xtc-toaster/contract";
import { groupOf, levelIn, withLevel } from "../../entities";
import type { FlowEdge, FlowNode, FlowPosition, FlowRoot } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import type { IdPort } from "../../ports";

// The instance back into its nodes (blender's Alt+G), in its level — the root or a group's inside: copies of its
// group's inside under new ids — an inner instance stays an instance — its own param values written in, wired where
// it stood (the contract's expandGroups for this one instance). The group stays — other instances and the left menu
// keep it. `restored` — the ids the nodes came back under: the store selects them. Null — not an instance
export type Ungrouped = FlowRoot & { restored: string[] };

const cornerOf = (nodes: readonly FlowNode[]): FlowPosition => ({
  x: Math.min(...nodes.map(({ position }) => position.x)),
  y: Math.min(...nodes.map(({ position }) => position.y)),
});

export class UngroupUseCase {
  constructor(private readonly id: IdPort) {}

  execute(
    root: FlowRoot,
    instanceId: string,
    level: string | null = null,
  ): Ungrouped | null {
    const { groups } = root;
    const { nodes, edges } = levelIn(root, level);
    const instance = nodes.find(({ id }) => id === instanceId);
    const group = groupOf(groups, instance);
    if (!instance || !group) return null;
    const renamed = new Map<string, string>();
    const id = (_: string, inner: string) => {
      if (!renamed.has(inner)) renamed.set(inner, this.id.generate());
      return renamed.get(inner)!;
    };
    const graph = expandGroups(FlowMapper.toGraph(nodes, edges, undefined, groups), {
      only: new Set([instanceId]),
      id,
    });
    // the inside keeps its layout, its top-left corner where the instance stood
    const inner = group.nodes.filter(
      ({ type }) => type !== "groupInput" && type !== "groupOutput",
    );
    const corner = inner.length > 0 ? cornerOf(inner) : { x: 0, y: 0 };
    const placed = new Map<string, FlowNode>(
      nodes.map((node) => [node.id, node]),
    );
    for (const node of inner)
      placed.set(id(instanceId, node.id), {
        ...node,
        position: {
          x: instance.position.x + node.position.x - corner.x,
          y: instance.position.y + node.position.y - corner.y,
        },
      });
    const added = new Set(inner.map((node) => id(instanceId, node.id)));
    const levelNodes = graph.nodes.map((node) => {
      const was = placed.get(node.id)!;
      return {
        ...was,
        id: node.id,
        data: node.data,
      } as FlowNode;
    });
    return {
      ...withLevel(root, level, levelNodes, graph.edges as FlowEdge[]),
      restored: [...added],
    };
  }
}
