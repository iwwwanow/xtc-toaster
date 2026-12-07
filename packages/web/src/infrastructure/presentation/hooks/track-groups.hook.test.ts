import { describe, expect, test } from "bun:test";
import type { Edge } from "@xyflow/svelte";
import type { AnimationTrack } from "@xtc-toaster/contract";
import type { FlowGroup, FlowNode } from "../../../application";
import { UNLINKED_GROUP, groupKeyFrames, trackGroups } from "./track-groups.hook";

describe("trackGroups", () => {
  const node = (id: string, type: string) =>
    ({ id, type, position: { x: 0, y: 0 }, data: {} }) as unknown as FlowNode;
  const link = (source: string, sourceHandle: string, track: string) =>
    ({
      id: `${source}-${track}`,
      source,
      sourceHandle,
      target: "a",
      targetHandle: track,
    }) as const;
  const t = (id: string, frames: number[] = []): AnimationTrack => ({
    id,
    keys: frames.map((frame) => ({ frame, value: 0 })),
  });
  const nodes = [
    node("c1", "corners"),
    node("m", "move"),
    node("c2", "corners"),
  ];
  const tracks = [
    t("track-1", [0, 23]),
    t("track-2"),
    t("track-3", [5]),
    t("track-4", [0]),
    t("track-5", [0, 12]),
  ];
  const edges = [
    link("c1", "topLeftX", "track-1"),
    link("m", "x", "track-3"),
    link("c2", "topLeftY", "track-4"),
    link("c1", "topLeftY", "track-5"),
  ];

  test("a group per source node in the order of its first track, unlinked on top, numbered when a type repeats", () => {
    const groups = trackGroups(nodes, edges, "a", tracks);
    expect(groups.map(({ id, name }) => [id, name])).toEqual([
      [UNLINKED_GROUP, "unlinked"],
      ["c1", "corners 1"],
      ["m", "move"],
      ["c2", "corners 2"],
    ]);
    expect(groups[1]!.rows.map(({ name, index }) => [name, index])).toEqual([
      ["topLeftX", 0],
      ["topLeftY", 4],
    ]);
    expect(groups[0]!.rows.map(({ name }) => name)).toEqual(["track 2"]);
  });

  test("a link from a node that is gone — the track is unlinked", () => {
    expect(trackGroups([], edges, "a", tracks).map(({ id }) => id)).toEqual([
      UNLINKED_GROUP,
    ]);
  });

  test("the summary row: every frame a track of the group has a key on, once", () => {
    const corners1 = trackGroups(nodes, edges, "a", tracks).find(
      ({ id }) => id === "c1",
    )!;
    expect(groupKeyFrames(corners1)).toEqual([0, 12, 23]);
  });

  test("a group's instance is named by its group, its rows by what it exposes", () => {
    const instance = {
      id: "g",
      type: "group",
      position: { x: 0, y: 0 },
      data: { group: "def" },
    } as unknown as FlowNode;
    // a group input's row wired to the inner node's param — the instance exposes it
    const definitions = [
      {
        id: "def",
        name: "group 1",
        nodes: [
          {
            id: "gi",
            type: "groupInput",
            position: { x: 0, y: 0 },
            data: { rows: [{ id: "row-1" }, { id: "row-2" }] },
          },
          {
            id: "op",
            type: "opacity",
            position: { x: 0, y: 0 },
            data: { opacity: 4 },
          },
        ],
        edges: [
          {
            id: "e",
            source: "op",
            sourceHandle: "opacity",
            target: "gi",
            targetHandle: "row-1",
          },
        ],
      },
    ] as unknown as FlowGroup[];
    const groups = trackGroups(
      [instance],
      [
        {
          id: "e",
          source: "g",
          sourceHandle: "row-1",
          target: "a",
          targetHandle: "track-1",
        } as Edge,
      ],
      "a",
      [t("track-1")],
      definitions,
    );
    expect(groups.map(({ id, name }) => [id, name])).toEqual([["g", "group 1"]]);
    expect(groups[0]!.rows.map(({ name }) => name)).toEqual([
      "opacity.opacity",
    ]);
  });
});

describe("tracks behind a delay", () => {
  const nodes = [
    { id: "m", type: "move", position: { x: 0, y: 0 }, data: { x: 0, y: 0 } },
    {
      id: "d",
      type: "delay",
      position: { x: 0, y: 0 },
      data: { frames: 3, rows: [{ id: "r1" }, { id: "r2" }] },
    },
    {
      id: "d2",
      type: "delay",
      position: { x: 0, y: 0 },
      data: { frames: -1, rows: [{ id: "r1" }] },
    },
  ] as unknown as FlowNode[];
  const edges = [
    {
      id: "1",
      source: "m",
      sourceHandle: "x",
      target: "d",
      targetHandle: "r1",
    },
    {
      id: "2",
      source: "d",
      sourceHandle: "r1",
      target: "a",
      targetHandle: "track-1",
    },
    {
      id: "3",
      source: "m",
      sourceHandle: "y",
      target: "d",
      targetHandle: "r2",
    },
    {
      id: "4",
      source: "d",
      sourceHandle: "r2",
      target: "d2",
      targetHandle: "r1",
    },
    {
      id: "5",
      source: "d2",
      sourceHandle: "r1",
      target: "a",
      targetHandle: "track-2",
    },
  ];
  const tracks: AnimationTrack[] = [
    { id: "track-1", keys: [] },
    { id: "track-2", keys: [] },
    { id: "track-3", keys: [] },
  ];

  test("they join the group of the param's node, the row shows the shift", () => {
    const groups = trackGroups(nodes, edges, "a", tracks);
    expect(groups.map(({ id, name }) => [id, name])).toEqual([
      [UNLINKED_GROUP, "unlinked"],
      ["m", "move"],
    ]);
    expect(groups[1]!.rows.map(({ name }) => name)).toEqual(["x +3", "y +2"]);
  });
});
