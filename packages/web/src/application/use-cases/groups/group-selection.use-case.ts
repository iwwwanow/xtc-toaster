import { validateGraph } from "@xtc-toaster/contract";
import { levelIn, withLevel } from "../../entities";
import type { FlowEdge, FlowGroup, FlowNode, FlowRoot } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import { ScopeMapper } from "../../mappers/scope.mapper";
import type { IdPort } from "../../ports";
import type { Message } from "../../localization";
import { CreateInstanceUseCase } from "./create-instance.use-case";

// A group made from the selected nodes of a level — the root or a group's inside, then the new group nests in it
// (blender's Ctrl+G, 10.11; nested 19.11): they move into a new definition, an instance takes their place. What
// crossed the selection's border:
// - pixel links in — all from one source (one output may feed several nodes inside): the group input feeds those
//   nodes, the source feeds the instance;
// - pixel links out — all from one node inside: it feeds the group output, the instance feeds what it fed;
// - param links out (into a track, a delay, a value, a factor, the open group's input) — exposed params: each wired
//   into a row of the group input (`row-1`, …, a free one under them), the instance's param of that row wired where it
//   went. A delay's row wired out is one too: the param behind it plays later.
// Refused, with the reason: nothing selected, input / output / animation / group input / group output in it, pixels
// from two sources or out of two nodes, a param wired in from outside. The new toast passes validateGraph.
// The root, the groups and the new group's and instance's ids, or the reason it can't
export type Grouped = FlowRoot & { group: string; instance: string };

const NODE_GAP_X = 400;

// the box the nodes stand in — their positions and the sizes xyflow measured them at (the store passes them in: the
// aggregate holds no ui fields)
type Size = { width?: number; height?: number };
const boxOf = (nodes: readonly FlowNode[], sizes?: ReadonlyMap<string, Size>) => {
  const width = ({ id }: FlowNode) => sizes?.get(id)?.width ?? 0;
  const height = ({ id }: FlowNode) => sizes?.get(id)?.height ?? 0;
  const xs = nodes.map(({ position }) => position.x);
  const ys = nodes.map(({ position }) => position.y);
  const rights = nodes.map((node) => node.position.x + width(node));
  const bottoms = nodes.map((node) => node.position.y + height(node));
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...rights),
    bottom: Math.max(...bottoms),
  };
};

// a group refuses a fixed node by its name: the five never go inside
const FIXED_LABELS: Record<string, string> = {
  input: "input",
  output: "output",
  animation: "animation",
  groupInput: "group input",
  groupOutput: "group output",
};

export class GroupSelectionUseCase {
  private readonly createInstance: CreateInstanceUseCase;

  constructor(private readonly id: IdPort) {
    this.createInstance = new CreateInstanceUseCase(id);
  }

  execute(
    root: FlowRoot,
    selected: readonly string[],
    level: string | null = null,
    sizes?: ReadonlyMap<string, Size>,
  ): Grouped | { error: Message } {
    const { groups } = root;
    const { nodes, edges } = levelIn(root, level);
    const inside = nodes.filter(({ id }) => selected.includes(id));
    if (inside.length === 0) return { error: { key: "group.empty_selection" } };
    const ids = new Set(inside.map(({ id }) => id));
    const stays = inside.find(({ type }) =>
      ["input", "output", "animation", "groupInput", "groupOutput"].includes(
        type,
      ),
    );
    if (stays)
      return {
        error: {
          key: "group.fixed_node",
          params: { node: FIXED_LABELS[stays.type] ?? stays.type },
        },
      };

    const within = edges.filter(
      ({ source, target }) => ids.has(source) && ids.has(target),
    );
    const into = edges.filter(
      ({ source, target }) => !ids.has(source) && ids.has(target),
    );
    const out = edges.filter(
      ({ source, target }) => ids.has(source) && !ids.has(target),
    );
    if (into.some(({ sourceHandle }) => sourceHandle))
      return { error: { key: "group.param_outside" } };
    const sources = new Set(into.map(({ source }) => source));
    if (sources.size > 1) return { error: { key: "group.pixels_in" } };
    const pixelOut = out.filter(({ sourceHandle }) => !sourceHandle);
    if (new Set(pixelOut.map(({ source }) => source)).size > 1)
      return { error: { key: "group.pixels_out" } };
    const paramOut = out.filter(({ sourceHandle }) => sourceHandle);

    // a row per param wired out (a param has one link out — the contract's «one track per param»)
    const rowOf = new Map<string, string>();
    for (const { source, sourceHandle } of paramOut) {
      const key = `${source}\0${sourceHandle}`;
      if (!rowOf.has(key)) rowOf.set(key, `row-${rowOf.size + 1}`);
    }
    const rows = [...rowOf.values(), `row-${rowOf.size + 1}`].map((id) => ({
      id,
    }));

    const group = this.id.generate();
    const instance = this.id.generate();
    const input = this.id.generate();
    const output = this.id.generate();
    const box = boxOf(inside, sizes);
    const middle = (box.top + box.bottom) / 2;
    const definition: FlowGroup = {
      id: group,
      name: this.nextName(groups),
      nodes: [
        {
          id: input,
          type: "groupInput",
          position: { x: box.left - NODE_GAP_X, y: middle },
          data: { rows },
        },
        ...inside,
        {
          id: output,
          type: "groupOutput",
          position: { x: box.right + NODE_GAP_X / 2, y: middle },
          data: {},
        },
      ],
      edges: [
        ...within,
        ...into.map(({ target, targetHandle }) => {
          const link = {
            source: input,
            target,
            ...(targetHandle && { targetHandle }),
          };
          return { id: `${input}-${target}${targetHandle ?? ""}`, ...link };
        }),
        ...[...new Set(pixelOut.map(({ source }) => source))].map((source) => ({
          id: `${source}-${output}`,
          source,
          target: output,
        })),
        ...[...rowOf].map(([key, row]) => {
          const [source, sourceHandle] = key.split("\0") as [string, string];
          return {
            id: `${source}-${sourceHandle}-${input}-${row}`,
            source,
            sourceHandle,
            target: input,
            targetHandle: row,
          };
        }),
      ],
    };
    const source = [...sources][0];
    const levelEdges: FlowEdge[] = [
      ...edges.filter(
        ({ source, target }) => !ids.has(source) && !ids.has(target),
      ),
      ...(source === undefined
        ? []
        : [{ id: `${source}-${instance}`, source, target: instance }]),
      ...pixelOut.map((edge) => ({
        ...edge,
        id: `${instance}-${edge.id}`,
        source: instance,
      })),
      ...paramOut.map((edge) => ({
        ...edge,
        id: `${instance}-${edge.id}`,
        source: instance,
        sourceHandle: rowOf.get(`${edge.source}\0${edge.sourceHandle}`)!,
      })),
    ];
    const levelNodes = [
      ...nodes.filter(({ id }) => !ids.has(id)),
      this.createInstance.execute(group, { x: box.left, y: box.top }, instance),
    ];
    const next = withLevel(root, level, levelNodes, levelEdges, [
      ...groups,
      definition,
    ]);
    const issue = validateGraph(
      ScopeMapper.of(next, null)(FlowMapper.toGraph(next.nodes, next.edges)),
    );
    if (issue) return { error: { key: issue.key, params: issue.params } };
    return { ...next, group, instance };
  }

  // `group 1`, `group 2`, … — the first number no group's name has
  private nextName(groups: readonly FlowGroup[]): string {
    let n = 1;
    while (groups.some(({ name }) => name === `group ${n}`)) n++;
    return `group ${n}`;
  }
}
