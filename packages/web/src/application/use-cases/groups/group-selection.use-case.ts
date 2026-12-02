import { validateGraph } from "@xtc-toaster/contract";
import {
  levelIn,
  withLevel,
  type FlowEdge,
  type FlowGroup,
  type FlowNode,
  type FlowRoot,
} from "../../entities";
import { scopeOf, toGraph } from "../graph";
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

// the box the nodes stand in — their positions, the size where measured
// TODO(stage 5): `measured` leaves the aggregate — the sizes will come in from xyflow
const boxOf = (nodes: readonly FlowNode[]) => {
  const xs = nodes.map(({ position }) => position.x);
  const ys = nodes.map(({ position }) => position.y);
  const rights = nodes.map(
    ({ position, measured }) => position.x + (measured?.width ?? 0),
  );
  const bottoms = nodes.map(
    ({ position, measured }) => position.y + (measured?.height ?? 0),
  );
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
  private readonly createInstance = new CreateInstanceUseCase();

  execute(
    root: FlowRoot,
    selected: readonly string[],
    level: string | null = null,
    newId: () => string = () => crypto.randomUUID(),
  ): Grouped | { error: string } {
    const { groups } = root;
    const { nodes, edges } = levelIn(root, level);
    const inside = nodes.filter(({ id }) => selected.includes(id));
    if (inside.length === 0) return { error: "select the nodes to group" };
    const ids = new Set(inside.map(({ id }) => id));
    const stays = inside.find(({ type }) =>
      ["input", "output", "animation", "groupInput", "groupOutput"].includes(
        type,
      ),
    );
    if (stays)
      return {
        error: `the ${FIXED_LABELS[stays.type] ?? stays.type} stays outside a group`,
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
      return {
        error: "a param wired in from outside — wire it inside the group",
      };
    const sources = new Set(into.map(({ source }) => source));
    if (sources.size > 1) return { error: "a group takes pixels from one node" };
    const pixelOut = out.filter(({ sourceHandle }) => !sourceHandle);
    if (new Set(pixelOut.map(({ source }) => source)).size > 1)
      return { error: "a group gives pixels out of one node" };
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

    const group = newId();
    const instance = newId();
    const input = newId();
    const output = newId();
    const box = boxOf(inside);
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
          deletable: false,
        },
        ...inside.map((node) => ({
          ...node,
          selected: false,
          dragging: false,
        })),
        {
          id: output,
          type: "groupOutput",
          position: { x: box.right + NODE_GAP_X / 2, y: middle },
          data: {},
          deletable: false,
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
      {
        ...this.createInstance.execute(
          group,
          { x: box.left, y: box.top },
          instance,
        ),
        selected: true,
      },
    ];
    const next = withLevel(root, level, levelNodes, levelEdges, [
      ...groups,
      definition,
    ]);
    const issue = validateGraph(
      scopeOf(next, null)(toGraph(next.nodes, next.edges)),
    );
    if (issue) return { error: issue.message };
    return { ...next, group, instance };
  }

  // `group 1`, `group 2`, … — the first number no group's name has
  private nextName(groups: readonly FlowGroup[]): string {
    let n = 1;
    while (groups.some(({ name }) => name === `group ${n}`)) n++;
    return `group ${n}`;
  }
}
