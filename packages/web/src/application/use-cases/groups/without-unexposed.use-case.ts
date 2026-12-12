import { isInstance } from "../../entities";
import type { FlowEdge, FlowGroup, FlowNode, FlowRoot } from "../../entities";
import { ExposedParamsUseCase } from "./exposed-params.use-case";

// What an edit inside a group takes away from its instances (12.11), wherever they stand — the root or inside
// another group (19.11): a row unwired, the param it exposed is gone, and with it each instance's own value for it
// and its links out of it — blender drops a socket's links with the socket. A link dropped inside a group may unwire
// that group's row in turn, so it goes on until nothing changes. The same arrays back when nothing goes
export class WithoutUnexposedUseCase {
  private readonly exposedParams = new ExposedParamsUseCase();

  execute({ nodes, edges, groups }: FlowRoot): FlowRoot {
    const level = (
      nodes: FlowNode[],
      edges: FlowEdge[],
      exposed: Map<string, Set<string>>,
    ) => {
      const rowsOf = (id: string) => {
        const node = nodes.find((node) => node.id === id);
        return isInstance(node) ? exposed.get(node.data.group) : undefined;
      };
      const kept = edges.filter(
        ({ source, sourceHandle }) =>
          !sourceHandle || (rowsOf(source)?.has(sourceHandle) ?? true),
      );
      let changed = false;
      const pruned = nodes.map((node) => {
        const rows = isInstance(node) ? exposed.get(node.data.group) : undefined;
        const own = isInstance(node) ? node.data.params : undefined;
        if (!rows || !own || Object.keys(own).every((id) => rows.has(id)))
          return node;
        changed = true;
        const params = Object.fromEntries(
          Object.entries(own).filter(([id]) => rows.has(id)),
        );
        return { ...node, data: { ...node.data, params } } as FlowNode;
      });
      return {
        nodes: changed ? pruned : nodes,
        edges: kept.length === edges.length ? edges : kept,
      };
    };
    let result = { nodes, edges, groups };
    // bounded: each round that changes something drops a link; a nesting deeper than the groups is a loop
    for (let round = 0; round <= groups.length; round++) {
      const exposed = new Map(
        result.groups.map((group) => [
          group.id,
          new Set(
            this.exposedParams
              .execute(result.groups, group)
              .map(({ id }) => id),
          ),
        ]),
      );
      const root = level(result.nodes, result.edges, exposed);
      let changed = root.nodes !== result.nodes || root.edges !== result.edges;
      const next = result.groups.map((group) => {
        const inside = level(group.nodes, group.edges, exposed);
        if (inside.nodes === group.nodes && inside.edges === group.edges)
          return group;
        changed = true;
        return { ...group, ...inside };
      });
      if (!changed) break;
      result = { ...root, groups: next };
    }
    return result;
  }
}
