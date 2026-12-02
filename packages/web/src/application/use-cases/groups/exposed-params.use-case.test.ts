import { describe, expect, test } from "bun:test";
import type { FlowEdge, FlowGroup, FlowNode } from "../../entities";
import { ExposedParamsUseCase } from "./exposed-params.use-case";

const exposedParams = new ExposedParamsUseCase();

// a group whose rows expose: move.x, move.y behind a delay, and an inner instance's rotate.angle; row-1 is free
const groups = (): FlowGroup[] => [
  {
    id: "inner",
    name: "inner",
    nodes: [
      {
        id: "gi",
        type: "groupInput",
        position: { x: 0, y: 0 },
        data: { rows: [{ id: "row-1" }] },
      },
      {
        id: "rot",
        type: "rotate",
        position: { x: 0, y: 0 },
        data: { angle: 30 },
      },
      { id: "go", type: "groupOutput", position: { x: 0, y: 0 }, data: {} },
    ] as FlowNode[],
    edges: [
      { id: "a", source: "gi", target: "rot" },
      { id: "b", source: "rot", target: "go" },
      {
        id: "c",
        source: "rot",
        sourceHandle: "angle",
        target: "gi",
        targetHandle: "row-1",
      },
    ] as FlowEdge[],
  },
  {
    id: "def",
    name: "group 1",
    nodes: [
      {
        id: "gi",
        type: "groupInput",
        position: { x: 0, y: 0 },
        data: {
          rows: [
            { id: "row-1" },
            { id: "row-2" },
            { id: "row-3" },
            { id: "row-4" },
          ],
        },
      },
      {
        id: "m",
        type: "move",
        position: { x: 0, y: 0 },
        data: { x: 1, y: 2 },
      },
      {
        id: "d",
        type: "delay",
        position: { x: 0, y: 0 },
        data: { frames: 2, rows: [{ id: "r1" }] },
      },
      {
        id: "inst",
        type: "group",
        position: { x: 0, y: 0 },
        data: { group: "inner" },
      },
      { id: "go", type: "groupOutput", position: { x: 0, y: 0 }, data: {} },
    ] as FlowNode[],
    edges: [
      { id: "1", source: "gi", target: "m" },
      {
        id: "2",
        source: "m",
        sourceHandle: "x",
        target: "gi",
        targetHandle: "row-2",
      },
      {
        id: "3",
        source: "m",
        sourceHandle: "y",
        target: "d",
        targetHandle: "r1",
      },
      {
        id: "4",
        source: "d",
        sourceHandle: "r1",
        target: "gi",
        targetHandle: "row-3",
      },
      {
        id: "5",
        source: "inst",
        sourceHandle: "row-1",
        target: "gi",
        targetHandle: "row-4",
      },
    ] as FlowEdge[],
  },
];

const group = (id = "def") => groups().find((group) => group.id === id);

describe("exposedParams", () => {
  test("the rows that are wired, in the group input's order, with what ends behind them", () => {
    const exposed = exposedParams.execute(groups(), group());
    expect(
      exposed.map(({ id, node, param, behind }) => ({
        id,
        node,
        param,
        behind,
      })),
    ).toEqual([
      {
        id: "row-2",
        node: "m",
        param: "x",
        behind: { node: "m", param: "x", shift: 0 },
      },
      {
        id: "row-3",
        node: "d",
        param: "r1",
        behind: { node: "m", param: "y", shift: 2 },
      },
      {
        id: "row-4",
        node: "inst",
        param: "row-1",
        behind: { node: "inst", param: "row-1", shift: 0 },
      },
    ]);
    // where each row ends: a node's param, an inner instance's row down to rotate.angle
    expect(
      exposed.map(({ type, endParam, path, value }) => ({
        type,
        endParam,
        path,
        value,
      })),
    ).toEqual([
      { type: "move", endParam: "x", path: ["m"], value: 1 },
      { type: "move", endParam: "y", path: ["m"], value: 2 },
      { type: "rotate", endParam: "angle", path: ["inst", "rot"], value: 30 },
    ]);
    expect(exposed[0]!.bounds).toEqual({ min: -100, max: 100, initial: 10 });
  });

  test("no group, or a group that isn't in the definitions — nothing", () => {
    expect(exposedParams.execute(groups(), undefined)).toEqual([]);
    expect(exposedParams.execute([], group())).toEqual([]);
  });
});
