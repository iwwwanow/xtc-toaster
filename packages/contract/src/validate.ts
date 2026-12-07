import {
  isDriver,
  type AnimationNode,
  type DelayNode,
  type DriverNode,
  type GraphEdge,
  type GraphNode,
  type GroupDefinition,
  type GroupId,
  type GroupInputNode,
  type NodeId,
  type ToastGraph,
} from "./graph";
import { expandGroups, exposedEnd, exposedParams, instanceOf } from "./groups";
import { paramBounds } from "./params";
import { TOAST_GRAPH_VERSION } from "./constants";

// what is wrong and where — server sends it as render-error, web refuses the link; `group` — inside that group's
// definition, `nodeId` is an inner node there
export type GraphIssue = { message: string; nodeId?: NodeId; group?: GroupId };

// The link rules zod can't check: one link per target handle, handles only on layers rows and
// animation tracks, no cycles / self-links, nothing into the input or out of the output, exactly
// one input and output, at most one animation node, its keys and param links (animationIssue,
// paramLinkIssue). The whole graph, dead branches too — web and server judge a graph the same way.
// The first issue found or null.
// TODO: call it from ToastGraphSchema.superRefine — one entry point, fromToastFile's own checks go; stays a
// plain function for web canConnect, nodeId must reach the issue — docs/backlog/2026-11-01_validate-graph-into-zod.md
// a param link: from a numeric param of the source's type or out of a delay row, into a track, a delay row or a value's
// or a factor's one unnamed input (through a delay the param takes their number `frames` later — an animated one moves)
const paramLinkIssue = (
  from: GraphNode,
  to: AnimationNode | DelayNode | DriverNode,
  { sourceHandle, targetHandle }: GraphEdge,
): GraphIssue | null => {
  if (sourceHandle === undefined) return { message: "link a param", nodeId: to.id };
  if (from.type === "delay") {
    if (!from.data.rows.some(({ id }) => id === sourceHandle)) return { message: "link out of a delay row", nodeId: from.id };
  } else if (!paramBounds(from.type, sourceHandle)) return { message: "only a numeric param can be animated", nodeId: from.id };
  if (isDriver(to)) return targetHandle === undefined ? null : { message: `a ${to.type} has one input`, nodeId: to.id };
  if (to.type === "delay")
    return to.data.rows.some(({ id }) => id === targetHandle) ? null : { message: "link a delay row", nodeId: to.id };
  const track = to.data.tracks.find(({ id }) => id === targetHandle);
  if (!track) return { message: "link a track", nodeId: to.id };
  return null;
};

// one key per frame of a track. Allowed: a track without a link, like a layers row; a key past `frames` (frames is
// only what gets rendered) or out of the param's bounds (graphAtFrame clamps) — shortening or rewiring loses nothing
const animationIssue = ({ id, data: { tracks } }: AnimationNode): GraphIssue | null => {
  for (const { keys } of tracks) {
    if (new Set(keys.map(({ frame }) => frame)).size !== keys.length) return { message: "two keys on one frame", nodeId: id };
  }
  return null;
};

const validatePlain = ({ nodes, edges }: Pick<ToastGraph, "nodes" | "edges">): GraphIssue | null => {
  const byId = new Map<NodeId, GraphNode>();
  for (const node of nodes) {
    if (byId.has(node.id)) return { message: "duplicate node id", nodeId: node.id };
    byId.set(node.id, node);
  }

  // one of each for now — several inputs / outputs may come later
  const inputs = nodes.filter((node) => node.type === "input");
  const outputs = nodes.filter((node) => node.type === "output");
  if (inputs.length !== 1 || outputs.length !== 1) return { message: "graph needs exactly one input and one output" };

  const animations = nodes.filter((node) => node.type === "animation");
  if (animations.length > 1) return { message: "only one animation node in a graph", nodeId: animations[1]!.id };
  const issue = animations[0] && animationIssue(animations[0]);
  if (issue) return issue;

  const taken = new Set<string>();
  const animated = new Set<string>();
  const next = new Map<NodeId, NodeId[]>();
  for (const link of edges) {
    const { source, sourceHandle, target, targetHandle } = link;
    const from = byId.get(source);
    const to = byId.get(target);
    if (!from || !to) return { message: "edge points to a missing node" };
    if (source === target) return { message: "a node can't link to itself", nodeId: source };
    if (to.type === "input") return { message: "nothing links into the input", nodeId: target };
    if (from.type === "output") return { message: "nothing links out of the output", nodeId: source };
    if (from.type === "animation") return { message: "nothing links out of the animation node", nodeId: source };

    if (to.type === "animation" || to.type === "delay" || isDriver(to)) {
      const issue = paramLinkIssue(from, to, link);
      if (issue) return issue;
      // a param (or a delay row) feeds one track or one value: a second would fight it for the value
      const param = `${source}\0${sourceHandle}`;
      if (animated.has(param)) return { message: "one track per param", nodeId: target };
      animated.add(param);
    } else if (from.type === "delay") return { message: "a delay links only into a track, a delay, a value or a factor", nodeId: source };
    else if (sourceHandle !== undefined) return { message: "a param links only into a track, a delay, a value or a factor", nodeId: source };
    else if (isDriver(from)) return { message: `a ${from.type} links only its param`, nodeId: source };

    if (to.type === "layers") {
      if (!to.data.layers.some(({ id }) => id === targetHandle)) return { message: "link a layer row", nodeId: target };
    } else if (to.type !== "animation" && to.type !== "delay" && !isDriver(to) && targetHandle !== undefined)
      return { message: "only layers rows and animation tracks take a handle", nodeId: target };

    // a node's input, each layers row and each track take one link; a value's or a factor's — any number of params
    const handle = `${target}\0${targetHandle ?? ""}`;
    if (!isDriver(to) && taken.has(handle)) return { message: "one link per input", nodeId: target };
    taken.add(handle);
    next.set(source, [...(next.get(source) ?? []), target]);
  }

  // depth-first: a node met again while still on the stack closes a cycle
  const state = new Map<NodeId, "open" | "done">();
  const loopAt = (id: NodeId): NodeId | null => {
    if (state.get(id) === "done") return null;
    if (state.get(id) === "open") return id;
    state.set(id, "open");
    for (const target of next.get(id) ?? []) {
      const found = loopAt(target);
      if (found) return found;
    }
    state.set(id, "done");
    return null;
  };
  for (const { id } of nodes) {
    const nodeId = loopAt(id);
    if (nodeId) return { message: "the graph loops", nodeId };
  }
  return null;
};

// what may not sit inside a group's definition: the one animation node stays outside, the toast's input / output are
// the root's. A delay inside shifts what drives the param from outside (19.11), a group inside nests (19.11)
const NOT_IN_A_GROUP = new Set<GraphNode["type"]>(["animation", "input", "output"]);

// the param links into the group input — what the definition exposes: into a row of the group input, one per row,
// out of what ends at a numeric param (exposedEnd — a node's param, through delays, through an inner instance's row);
// a param exposed is driven from outside, so it feeds nothing else inside (`others` — the definition's other links)
const exposingIssue = (
  groups: readonly GroupDefinition[],
  definition: GroupDefinition,
  input: GroupInputNode,
  exposing: GraphEdge[],
  others: GraphEdge[],
): GraphIssue | null => {
  const rows = new Set<string>();
  const params = new Set<string>();
  for (const { source, sourceHandle, targetHandle } of exposing) {
    if (!definition.nodes.some(({ id }) => id === source)) return { message: "edge points to a missing node" };
    if (targetHandle === undefined || !input.data.rows.some(({ id }) => id === targetHandle))
      return { message: "link a group input row", nodeId: input.id };
    if (rows.has(targetHandle)) return { message: "one link per input", nodeId: input.id };
    rows.add(targetHandle);
    if (!exposedEnd(groups, definition, targetHandle)) return { message: "only a numeric param can be exposed", nodeId: source };
    const param = `${source}\0${sourceHandle}`;
    const elsewhere = others.some((link) => link.source === source && link.sourceHandle === sourceHandle);
    if (params.has(param) || elsewhere) return { message: "one track per param", nodeId: source };
    params.add(param);
  }
  return null;
};

// a definition's own links, judged like a graph: its groupInput / groupOutput stand for the input / output, the
// instances inside expanded, the param links into the group input apart (exposingIssue)
const definitionIssue = (groups: readonly GroupDefinition[], definition: GroupDefinition): GraphIssue | null => {
  const at = (issue: GraphIssue): GraphIssue => ({ ...issue, group: definition.id });
  const count = (type: GraphNode["type"]) => definition.nodes.filter((node) => node.type === type).length;
  if (count("groupInput") !== 1 || count("groupOutput") !== 1) return at({ message: "a group needs one group input and one group output" });
  const misplaced = definition.nodes.find(({ type }) => NOT_IN_A_GROUP.has(type));
  if (misplaced) return at({ message: `no ${misplaced.type} inside a group`, nodeId: misplaced.id });
  const input = definition.nodes.find((node) => node.type === "groupInput") as GroupInputNode;
  const exposes = (link: GraphEdge) => link.target === input.id && link.sourceHandle !== undefined;
  const exposing = definition.edges.filter(exposes);
  const others = definition.edges.filter((link) => !exposes(link));
  const instances = instancesIssue(groups, definition.nodes, others);
  if (instances) return at(instances);
  const asGraph: ToastGraph = {
    version: TOAST_GRAPH_VERSION,
    nodes: definition.nodes.map((node): GraphNode => {
      if (node.type === "groupInput") return { id: node.id, type: "input", data: { imageId: null } };
      if (node.type === "groupOutput") return { id: node.id, type: "output", data: {} };
      return node;
    }),
    edges: others,
    groups: [...groups],
  };
  const plain = validatePlain(expandGroups(asGraph));
  const issue = (plain?.nodeId ? { ...plain, nodeId: instanceOf(asGraph, plain.nodeId) } : plain) ?? exposingIssue(groups, definition, input, exposing, others);
  return issue && at(issue);
};

// an instance's own rules, at the root or inside a definition: it names an existing definition and only the params
// it exposes (exposedParams), within their bounds (exposedEnd); a link into it takes no handle, one out of it leaves
// an exposed param or its output — expandGroups would drop the rest
const instancesIssue = (groups: readonly GroupDefinition[], nodes: readonly GraphNode[], edges: readonly GraphEdge[]): GraphIssue | null => {
  const instances = new Map<NodeId, GroupDefinition>();
  for (const node of nodes) {
    if (node.type !== "group") continue;
    const definition = groups.find(({ id }) => id === node.data.group);
    if (!definition) return { message: "a group that isn't there", nodeId: node.id };
    instances.set(node.id, definition);
    for (const [id, value] of Object.entries(node.data.params ?? {})) {
      const end = exposedEnd(groups, definition, id);
      if (!end) return { message: "not a param of this group", nodeId: node.id };
      if (value < end.bounds.min || value > end.bounds.max) return { message: `${id} out of its bounds`, nodeId: node.id };
    }
  }
  for (const { source, sourceHandle, target, targetHandle } of edges) {
    if (instances.has(target) && targetHandle !== undefined) return { message: "a group has one input", nodeId: target };
    const from = instances.get(source);
    if (from && sourceHandle !== undefined && !exposedParams(from).some(({ id }) => id === sourceHandle))
      return { message: "not a param of this group", nodeId: source };
  }
  return null;
};

// a definition that holds an instance of itself, at any depth — its expansion would never end; the definitions
// otherwise, the inner ones before the ones holding them
const nestingOrder = (groups: readonly GroupDefinition[]): { order: GroupDefinition[] } | { loop: GroupDefinition } => {
  const state = new Map<GroupId, "open" | "done">();
  const order: GroupDefinition[] = [];
  const visit = (definition: GroupDefinition): GroupDefinition | null => {
    if (state.get(definition.id) === "done") return null;
    if (state.get(definition.id) === "open") return definition;
    state.set(definition.id, "open");
    for (const node of definition.nodes) {
      const inner = node.type === "group" ? groups.find(({ id }) => id === node.data.group) : undefined;
      const loop = inner && visit(inner);
      if (loop) return loop;
    }
    state.set(definition.id, "done");
    order.push(definition);
    return null;
  };
  for (const definition of groups) {
    const loop = visit(definition);
    if (loop) return { loop };
  }
  return { order };
};

// The group rules zod can't check (docs/backlog/sprints/sprint-5.spec.md, «node groups»): unique definitions, none holding
// itself (nestingOrder), each one sound (definitionIssue, the inner ones first), group inputs / outputs only inside,
// the root's instances (instancesIssue)
const groupsIssue = ({ nodes, edges, groups = [] }: ToastGraph): GraphIssue | null => {
  const ids = new Set<GroupId>();
  for (const { id } of groups) {
    if (ids.has(id)) return { message: "duplicate group id", group: id };
    ids.add(id);
  }
  const nesting = nestingOrder(groups);
  if ("loop" in nesting) return { message: "a group can't hold itself", group: nesting.loop.id };
  for (const definition of nesting.order) {
    const issue = definitionIssue(groups, definition);
    if (issue) return issue;
  }
  const misplaced = nodes.find(({ type }) => type === "groupInput" || type === "groupOutput");
  if (misplaced) return { message: "a group input / output only inside a group", nodeId: misplaced.id };
  return instancesIssue(groups, nodes, edges);
};
// The link rules zod can't check, over the whole toast: the groups first (groupsIssue), then the graph with them
// expanded (validatePlain) — an issue on an expanded node points at its instance
export const validateGraph = (graph: ToastGraph): GraphIssue | null => {
  const issue = groupsIssue(graph);
  if (issue) return issue;
  const plain = validatePlain(expandGroups(graph));
  return plain?.nodeId ? { ...plain, nodeId: instanceOf(graph, plain.nodeId) } : plain;
};
