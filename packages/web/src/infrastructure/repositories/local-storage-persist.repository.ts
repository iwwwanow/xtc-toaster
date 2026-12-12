import type { XYPosition } from "@xyflow/svelte";
import type { AnimationExport } from "@xtc-toaster/contract";
import { FromToastFileUseCase, FlowMapper } from "web/application";
import type {
  Flow,
  FlowEdge,
  FlowGroup,
  FlowNode,
  FlowRoot,
  PersistRepository,
} from "web/application";

const fromToastFile = new FromToastFileUseCase();

// the editor survives a page reload: the graph with its picture, groups and export settings, and where the nodes stand
// (a group's inside — under `groupPositions`, by the group's id).
// the picture lives on the server for UPLOADS_TTL_HOURS — an expired one is the input's `image not found`
export const STORAGE_KEY = "xtc-toaster:editor";

type Positions = Record<string, XYPosition>;
type Saved = {
  graph: unknown;
  positions: Positions;
  groupPositions?: Record<string, Positions>;
};

const positionsOf = (nodes: readonly FlowNode[]): Positions =>
  Object.fromEntries(nodes.map(({ id, position: { x, y } }) => [id, { x, y }]));

export const toSaved = (
  nodes: FlowNode[],
  edges: FlowEdge[],
  settings?: AnimationExport,
  groups: readonly FlowGroup[] = [],
): string =>
  JSON.stringify({
    graph: FlowMapper.toGraph(nodes, edges, settings, groups),
    positions: positionsOf(nodes),
    ...(groups.length > 0 && {
      groupPositions: Object.fromEntries(
        groups.map(({ id, nodes }) => [id, positionsOf(nodes)]),
      ),
    }),
  } satisfies Saved);

const imageIdOf = (graph: unknown): string | null => {
  const nodes = (
    graph as {
      nodes?: { type?: unknown; data?: { imageId?: unknown } }[];
    } | null
  )?.nodes;
  const imageId = Array.isArray(nodes)
    ? nodes.find((node) => node?.type === "input")?.data?.imageId
    : null;
  return typeof imageId === "string" ? imageId : null;
};

const isPosition = (value: unknown): value is XYPosition =>
  typeof value === "object" &&
  value !== null &&
  Number.isFinite((value as XYPosition).x) &&
  Number.isFinite((value as XYPosition).y);

// the same checks as an imported toast file; anything off (an old format, a hand edit) → null, the default graph
export const fromSaved = (text: string | null): Flow | null => {
  if (!text) return null;
  try {
    const { graph, positions, groupPositions } = JSON.parse(
      text,
    ) as Partial<Saved>;
    const flow = fromToastFile.execute(JSON.stringify(graph), imageIdOf(graph));
    const placed = (nodes: FlowNode[], at: Positions | undefined) =>
      nodes.map((node) => {
        const position = at?.[node.id];
        return isPosition(position) ? { ...node, position } : node;
      });
    const groups = flow.groups?.map((group) => ({
      ...group,
      nodes: placed(group.nodes, groupPositions?.[group.id]),
    }));
    return {
      ...flow,
      nodes: placed(flow.nodes, positions),
      ...(groups && { groups }),
    };
  } catch (error) {
    console.error("saved editor dropped", error);
    return null;
  }
};

// the toast a saved string opens as — the whole flow, groups and export settings filled in
export const readSaved = (text: string | null): FlowRoot | null => {
  const flow = fromSaved(text);
  return flow && {
    nodes: flow.nodes,
    edges: flow.edges,
    groups: flow.groups ?? [],
    export: flow.export ?? {},
  };
};

type StorageLike = Pick<Storage, "getItem" | "setItem">;

// The editor in the browser's localStorage: a private window, blocked site data, a full quota — the editor works, it
// just doesn't remember
export class LocalStoragePersistRepository implements PersistRepository {
  constructor(private readonly storage: StorageLike = localStorage) {}

  load(): FlowRoot | null {
    try {
      return readSaved(this.storage.getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  }

  save({ nodes, edges, groups, export: settings }: FlowRoot): void {
    try {
      this.storage.setItem(STORAGE_KEY, toSaved(nodes, edges, settings, groups));
    } catch (error) {
      console.error("editor not saved", error);
    }
  }
}
