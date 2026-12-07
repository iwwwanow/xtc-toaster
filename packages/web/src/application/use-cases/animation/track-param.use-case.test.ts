import { describe, expect, test } from "bun:test";
import type { FlowNode } from "../../entities";
import { TrackParamUseCase } from "./track-param.use-case";

const trackParam = new TrackParamUseCase();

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

describe("trackParam", () => {
  test("the param a track drives, through the delays on the way", () => {
    expect(trackParam.execute(nodes, edges, "a", "track-2")).toMatchObject({
      node: { id: "m" },
      param: "y",
      shift: 2,
    });
    expect(trackParam.execute(nodes, edges, "a", "track-1")).toMatchObject({
      node: { id: "m" },
      param: "x",
      shift: 3,
    });
  });

  test("an unlinked track — none", () => {
    expect(trackParam.execute(nodes, edges, "a", "track-3")).toBeNull();
  });
});
