import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import type { FlowNode } from "../graph";
import { AddLinkedTrackUseCase } from "./add-linked-track.use-case";
import { AddTrackUseCase } from "./add-track.use-case";

describe("a track made by a wire dropped on + track", () => {
  const tracks: AnimationTrack[] = [
    { id: "track-1", keys: [] },
    { id: "track-2", keys: [] },
    { id: "track-3", keys: [] },
  ];
  const edges = [
    {
      id: "e1",
      source: "m",
      sourceHandle: "x",
      target: "a",
      targetHandle: "track-1",
    },
    {
      id: "e3",
      source: "c",
      sourceHandle: "topLeftX",
      target: "a",
      targetHandle: "track-3",
    },
  ];

  const nodes = [
    { id: "m", type: "move", position: { x: 0, y: 0 }, data: { x: 0, y: 0 } },
    { id: "c", type: "corners", position: { x: 0, y: 0 }, data: {} },
  ] as unknown as FlowNode[];

  test("goes on top of its node's group, so the group stays in place; a new node's — on top", () => {
    const addLinkedTrack = new AddLinkedTrackUseCase();
    expect(addLinkedTrack.execute(nodes, edges, "a", tracks, "c")).toBe(2);
    expect(addLinkedTrack.execute(nodes, edges, "a", tracks, "m")).toBe(0);
    expect(addLinkedTrack.execute(nodes, edges, "a", tracks, "new")).toBe(0);
    expect(
      new AddTrackUseCase()
        .execute(tracks, 2)
        .map(({ id }) => id),
    ).toEqual(["track-1", "track-2", "track-4", "track-3"]);
  });
});
