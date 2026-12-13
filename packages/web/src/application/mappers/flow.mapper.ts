import { RawToastGraphSchema, TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type {
  AnimationExport,
  GraphEdge,
  GraphNode,
  GroupDefinition,
  ToastGraph,
} from "@xtc-toaster/contract";
import type { Flow, FlowEdge, FlowGroup, FlowNode, Level } from "../entities";
import { layout } from "../shared";

// The editor's model ↔ the toast: positions xyflow draws by, the graph the server and the toast file take back
// (decided 02.12 — not a use case, so it stays in application/mappers/, not contract or entities). The left menu
// and the node labels are presentation (03.12). The conversions the rest of the application takes are static
// methods; the steps only they use stay private.

export class FlowMapper {
  // the toast as the editor shows it: positions filled in
  static toFlow(graph: ToastGraph): Flow {
    return {
      nodes: layout(graph),
      edges: graph.edges.map(FlowMapper.toEdge),
      ...(graph.groups && graph.groups.length > 0 && {
        groups: graph.groups.map((group) => ({ ...group, nodes: layout(group), edges: group.edges.map(FlowMapper.toEdge) })),
      }),
      ...FlowMapper.exportField(graph.export),
    };
  }

  // strips what only the editor keeps (position, the ui fields) — server does not depend on xyflow.
  // The format only: the editor's graph may be mid-edit (a second animation node, a row just added) — the link rules
  // run when the graph leaves the editor (a toast file import, the ws schema on the server)
  static toGraph(
    nodes: FlowNode[],
    edges: FlowEdge[],
    settings?: AnimationExport,
    groups?: readonly FlowGroup[],
  ): ToastGraph {
    return RawToastGraphSchema.parse({
      version: TOAST_GRAPH_VERSION,
      nodes: nodes.map(FlowMapper.toNode),
      edges: edges.map(FlowMapper.toEdge),
      ...FlowMapper.groupsField(groups),
      ...FlowMapper.exportField(settings),
    });
  }

  // a level of the flow as the toast keeps it: xyflow's null handles dropped
  static toLevel(nodes: readonly (FlowNode | GraphNode)[], edges: readonly (FlowEdge | GraphEdge)[]): Level {
    return { nodes: nodes.map(FlowMapper.toNode), edges: edges.map(FlowMapper.toEdge) };
  }

  // one drawn link as the toast keeps it: xyflow has a handle null on a node with one unnamed handle — the contract
  // has no field then
  static toEdge({ id, source, sourceHandle, target, targetHandle }: FlowEdge | GraphEdge): GraphEdge {
    return {
      id,
      source,
      target,
      ...(sourceHandle && { sourceHandle }),
      ...(targetHandle && { targetHandle }),
    };
  }

  // a group definition as the toast keeps it: the inside without positions
  static toDefinition({ id, name, nodes, edges }: FlowGroup | GroupDefinition): GroupDefinition {
    return { id, name, ...FlowMapper.toLevel(nodes, edges) };
  }

  private static toNode({ id, type, data }: FlowNode | GraphNode): GraphNode {
    return { id, type, data } as GraphNode;
  }

  // group definitions as the toast keeps them: none — no field
  private static groupsField(groups: readonly (FlowGroup | GroupDefinition)[] | undefined) {
    return groups && groups.length > 0 ? { groups: groups.map(FlowMapper.toDefinition) } : {};
  }

  // export settings as the toast keeps them: nothing set — no field
  private static exportField(settings: AnimationExport | undefined) {
    return settings && Object.keys(settings).length > 0 ? { export: settings } : {};
  }
}
