import { describe, expect, test } from "bun:test";
import type { FlowEdge, FlowGroup, FlowNode } from "../../entities";
import { expandGroups, TOAST_GRAPH_VERSION, validateGraph } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";
import { FlowMapper } from "../../mappers/flow.mapper";
import type { MessageKey } from "../../localization";
import { GroupSelectionUseCase } from "./group-selection.use-case";
import type { Grouped } from "./group-selection.use-case";
import { ExposedParamsUseCase } from "./exposed-params.use-case";
import { UngroupUseCase } from "./ungroup.use-case";

const ids = (prefix = "id") => {
  let n = 0;
  return { generate: () => `${prefix}${++n}` };
};
const groupSelection = (id = ids()) => new GroupSelectionUseCase(id);
const ungroup = (id = ids()) => new UngroupUseCase(id);
const exposedParams = new ExposedParamsUseCase();

// in → blur → opacity → out, opacity's param on a track; a value drives blur's radius
const toast = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "bl", type: "blur", data: { radius: 4 } },
    { id: "op", type: "opacity", data: { opacity: 0.5 } },
    { id: "out", type: "output", data: {} },
    {
      id: "anim",
      type: "animation",
      data: {
        fps: 24,
        frames: 4,
        tracks: [{ id: "t1", keys: [{ frame: 0, value: 0.2 }] }],
      },
    },
    { id: "v", type: "value", data: { value: 7 } },
    { id: "free", type: "opacity", data: { opacity: 1 } },
  ],
  edges: [
    { id: "1", source: "in", target: "bl" },
    { id: "2", source: "bl", target: "op" },
    { id: "3", source: "op", target: "out" },
    {
      id: "4",
      source: "op",
      sourceHandle: "opacity",
      target: "anim",
      targetHandle: "t1",
    },
    { id: "5", source: "bl", sourceHandle: "radius", target: "v" },
  ],
});
const root = (graph = toast()) => {
  const flow = FlowMapper.toFlow(graph);
  return { nodes: flow.nodes, edges: flow.edges, groups: flow.groups ?? [] };
};
const links = (edges: readonly FlowEdge[]) =>
  edges
    .map(
      ({ source, sourceHandle, target, targetHandle }) =>
        `${source}${sourceHandle ? `.${sourceHandle}` : ""}>${target}${targetHandle ? `:${targetHandle}` : ""}`,
    )
    .sort();
const grouped = (selected: string[], graph = toast()): Grouped => {
  const result = groupSelection().execute(root(graph), selected, null);
  if ("error" in result) throw new Error(result.error.key);
  return result;
};
const whole = ({
  nodes,
  edges,
  groups,
}: {
  nodes: FlowNode[];
  edges: FlowEdge[];
  groups: FlowGroup[];
}) => FlowMapper.toGraph(nodes, edges, undefined, groups);

describe("groupSelection", () => {
  test("the selection into a group: pixels in and out through the instance, a param wired out — a group input row", () => {
    const result = grouped(["bl", "op"]);
    // id1 group, id2 instance, id3 group input, id4 group output
    expect(result.group).toBe("id1");
    expect(result.instance).toBe("id2");
    expect(result.nodes.map(({ id }) => id).sort()).toEqual([
      "anim",
      "free",
      "id2",
      "in",
      "out",
      "v",
    ]);
    // a row per param wired out, in the links' order, a free one under them
    expect(links(result.edges)).toEqual([
      "id2.row-1>anim:t1",
      "id2.row-2>v",
      "id2>out",
      "in>id2",
    ]);
    const [definition] = result.groups;
    expect(definition!.name).toBe("group 1");
    const input = definition!.nodes.find(({ type }) => type === "groupInput")!;
    expect(input.data).toEqual({
      rows: [{ id: "row-1" }, { id: "row-2" }, { id: "row-3" }],
    });
    expect(links(definition!.edges)).toEqual([
      "bl.radius>id3:row-2",
      "bl>op",
      "id3>bl",
      "op.opacity>id3:row-1",
      "op>id4",
    ]);
    expect(
      exposedParams
        .execute(result.groups, definition)
        .map(({ id, behind, endParam }) => [id, behind, endParam]),
    ).toEqual([
      ["row-1", { node: "op", param: "opacity", shift: 0 }, "opacity"],
      ["row-2", { node: "bl", param: "radius", shift: 0 }, "radius"],
    ]);
    expect(validateGraph(whole(result))).toBeNull();
  });

  test("renders the same as before: the expanded toast is the old one under new ids", () => {
    const expanded = expandGroups(whole(grouped(["bl", "op"])));
    expect(expanded.nodes.map(({ id }) => id).sort()).toEqual([
      "anim",
      "free",
      "id2/bl",
      "id2/op",
      "in",
      "out",
      "v",
    ]);
    expect(links(expanded.edges as FlowEdge[])).toEqual([
      "id2/bl.radius>v",
      "id2/bl>id2/op",
      "id2/op.opacity>anim:t1",
      "id2/op>out",
      "in>id2/bl",
    ]);
  });

  test("one source feeding two nodes inside: the group input feeds both, the instance takes one link", () => {
    const graph = toast();
    graph.nodes.push({
      id: "ly",
      type: "layers",
      data: {
        layers: [
          { id: "a", blendMode: "normal" },
          { id: "b", blendMode: "normal" },
        ],
      },
    });
    graph.edges = [
      { id: "1", source: "in", target: "bl" },
      { id: "2", source: "in", target: "ly", targetHandle: "b" },
      { id: "3", source: "bl", target: "ly", targetHandle: "a" },
      { id: "4", source: "ly", target: "out" },
    ];
    const result = grouped(["bl", "ly"], graph);
    expect(links(result.edges)).toEqual(["id2>out", "in>id2"]);
    expect(links(result.groups[0]!.edges)).toEqual([
      "bl>ly:a",
      "id3>bl",
      "id3>ly:b",
      "ly>id4",
    ]);
  });

  test("a node with nothing in or out: an instance with no links, nothing wired inside", () => {
    const result = grouped(["free"]);
    expect(links(result.edges).filter((link) => link.includes("id2"))).toEqual(
      [],
    );
    expect(result.groups[0]!.edges).toEqual([]);
  });

  test.each([
    [[], "group.empty_selection"],
    [["in", "bl"], "group.fixed_node"],
    [["anim"], "group.fixed_node"],
    [["free"], null],
  ])("%j → %s", (selected, error) => {
    const result = groupSelection().execute(root(), selected, null);
    expect("error" in result ? result.error.key : null).toBe(error as MessageKey | null);
  });

  test("pixels from two sources, or out of two nodes — refused", () => {
    const graph = toast();
    graph.nodes.push({
      id: "ly",
      type: "layers",
      data: {
        layers: [
          { id: "a", blendMode: "normal" },
          { id: "b", blendMode: "normal" },
        ],
      },
    });
    graph.edges = [
      { id: "1", source: "in", target: "bl" },
      { id: "2", source: "bl", target: "op" },
      { id: "3", source: "op", target: "ly", targetHandle: "a" },
      { id: "4", source: "bl", target: "ly", targetHandle: "b" },
      { id: "5", source: "ly", target: "out" },
    ];
    expect(
      groupSelection().execute(root(graph), ["ly"], null),
    ).toEqual({
      error: { key: "group.pixels_in" },
    });
    expect(
      groupSelection().execute(root(graph), ["bl", "op"], null),
    ).toEqual({
      error: { key: "group.pixels_out" },
    });
  });

  test("a param wired in from outside — refused", () => {
    expect(groupSelection().execute(root(), ["v"], null)).toEqual({
      error: { key: "group.param_outside" },
    });
    // wired inside the selection — stays inside
    expect(
      groupSelection().execute(root(), ["bl", "v"], null),
    ).not.toHaveProperty("error");
  });

  test("a delay in the selection goes in: its row wired out — a group input row, the param plays later", () => {
    const graph = toast();
    graph.nodes.push({
      id: "d",
      type: "delay",
      data: { frames: 2, rows: [{ id: "r1" }] },
    });
    graph.edges = [
      ...graph.edges.filter(({ id }) => id !== "4"),
      {
        id: "6",
        source: "op",
        sourceHandle: "opacity",
        target: "d",
        targetHandle: "r1",
      },
      {
        id: "7",
        source: "d",
        sourceHandle: "r1",
        target: "anim",
        targetHandle: "t1",
      },
    ];
    const result = grouped(["bl", "op", "d"], graph);
    expect(links(result.edges)).toContain("id2.row-2>anim:t1");
    const param = exposedParams
      .execute(result.groups, result.groups[0])
      .find(({ node }) => node === "d");
    expect(param).toMatchObject({
      id: "row-2",
      node: "d",
      param: "r1",
      behind: { node: "op", param: "opacity", shift: 2 },
      type: "opacity",
      endParam: "opacity",
      path: ["op"],
    });
    expect(param!.bounds).toMatchObject({ min: 0, max: 1 });
    expect(validateGraph(whole(result))).toBeNull();
    // the instance's own value goes into the param behind the delay
    const nodes = result.nodes.map((node) =>
      node.type === "group"
        ? { ...node, data: { ...node.data, params: { "row-2": 0.25 } } }
        : node,
    );
    const plain = expandGroups(whole({ ...result, nodes }));
    expect(plain.nodes.find(({ id }) => id === "id2/op")?.data).toEqual({
      opacity: 0.25,
    });
  });

  test("an instance in the selection nests: its param wired out — the outer group's row", () => {
    const first = grouped(["bl", "op"]);
    const result = groupSelection(ids("n")).execute(first, ["id2"], null);
    if ("error" in result) throw new Error(result.error.key);
    expect(result.groups.map(({ name }) => name)).toEqual([
      "group 1",
      "group 2",
    ]);
    const outer = result.groups[1]!;
    expect(outer.nodes.find(({ id }) => id === "id2")?.type).toBe("group");
    const exposed = exposedParams.execute(result.groups, outer);
    expect(
      exposed.map(({ behind, path, endParam }) => [behind, path, endParam]),
    ).toEqual([
      [
        { node: "id2", param: "row-1", shift: 0 },
        ["id2", "op"],
        "opacity",
      ],
      [
        { node: "id2", param: "row-2", shift: 0 },
        ["id2", "bl"],
        "radius",
      ],
    ]);
    expect(validateGraph(whole(result))).toBeNull();
    // expanded all the way down: the picture goes through blur and opacity
    const plain = expandGroups(whole(result));
    expect(
      plain.nodes
        .filter(({ type }) => type === "blur" || type === "opacity")
        .map(({ id }) => id.split("/").length)
        .sort(),
    ).toEqual([1, 3, 3]);
  });

  test("inside a group: the selection nests there, the open group's input row wired to the new instance", () => {
    const first = grouped(["bl", "op"]);
    // id1 group, id2 instance, id3 group input, id4 group output; now `op` inside id1 into a group of its own
    // n1 group, n2 instance, n3 its group input, n4 its group output
    const result = groupSelection(ids("n")).execute(first, ["op"], "id1");
    if ("error" in result) throw new Error(result.error.key);
    const [outer, inner] = result.groups;
    expect(inner!.nodes.map(({ id }) => id).sort()).toEqual(["n3", "n4", "op"]);
    // within group 1: bl → the new instance → group output; the instance's row exposed in group 1's row-1
    expect(links(outer!.edges)).toEqual([
      "bl.radius>id3:row-2",
      "bl>n2",
      "id3>bl",
      "n2.row-1>id3:row-1",
      "n2>id4",
    ]);
    // the root is as it was
    expect(result.nodes).toBe(first.nodes);
    expect(validateGraph(whole(result))).toBeNull();
    expect(
      exposedParams
        .execute(result.groups, outer)
        .map(({ behind, endParam }) => [behind, endParam]),
    ).toEqual([
      [{ node: "n2", param: "row-1", shift: 0 }, "opacity"],
      [{ node: "bl", param: "radius", shift: 0 }, "radius"],
    ]);
    // and back: ungroup inside group 1 puts opacity there again
    const back = ungroup(ids("b")).execute(result, "n2", "id1")!;
    expect(back.groups[0]!.nodes.map(({ type }) => type).sort()).toEqual([
      "blur",
      "groupInput",
      "groupOutput",
      "opacity",
    ]);
    expect(validateGraph(whole(back))).toBeNull();
  });

  test("a group input / output in the selection — refused", () => {
    const first = grouped(["bl", "op"]);
    expect(
      groupSelection().execute(first, ["id3", "bl"], "id1"),
    ).toEqual({
      error: { key: "group.fixed_node", params: { node: "group input" } },
    });
  });

  test("the next group is `group 2`", () => {
    const result = grouped(["bl", "op"]);
    const again = groupSelection(ids("x")).execute(result, ["free"], null);
    expect(
      "error" in again ? null : again.groups.map(({ name }) => name),
    ).toEqual(["group 1", "group 2"]);
  });

  test("the next group skips the taken numbers", () => {
    const result = grouped(["bl", "op"]);
    const dummy = {
      id: "g3",
      name: "group 3",
      nodes: [
        {
          id: "dgi",
          type: "groupInput",
          position: { x: 0, y: 0 },
          data: { rows: [] },
        },
        {
          id: "dgo",
          type: "groupOutput",
          position: { x: 0, y: 0 },
          data: {},
        },
      ],
      edges: [],
    } as FlowGroup;
    const again = groupSelection(ids("n")).execute(
      { ...result, groups: [...result.groups, dummy] },
      ["free"],
      null,
    );
    expect(
      "error" in again ? null : again.groups.map(({ name }) => name),
    ).toEqual(["group 1", "group 3", "group 2"]);
  });
});
