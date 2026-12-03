import { describe, expect, test } from "bun:test";
import { INITIAL_DATA, PARAMS } from "@xtc-toaster/contract";
import { MENU_NODE_TYPES, toGraph } from "./flow-graph";
import { CreateNodeUseCase } from "./create-node.use-case";

const createNode = new CreateNodeUseCase();

describe("createNode", () => {
  test("a uuid, the drop position and the initial params", () => {
    const node = createNode.execute("colorNoise", { x: 10, y: 20 });
    expect(node.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(node.position).toEqual({ x: 10, y: 20 });
    expect(node.data).toEqual({
      deviationCoefficient: PARAMS.colorNoise.deviationCoefficient.initial,
    });
  });

  test("a hue mask starts with every param at its initial", () => {
    const { data } = createNode.execute("selectColor", { x: 0, y: 0 });
    expect(data).toEqual({
      hue: PARAMS.selectColor.hue.initial,
      tolerance: PARAMS.selectColor.tolerance.initial,
    });
  });

  test("a y-rotation starts with every param at its initial", () => {
    const { data } = createNode.execute("turn3d", { x: 0, y: 0 });
    expect(data).toEqual({
      angle: PARAMS.turn3d.angle.initial,
      focalLength: PARAMS.turn3d.focalLength.initial,
    });
  });

  test.each([
    "blur",
    "selectVivid",
    "selectBright",
    "move",
    "rotate",
    "scale",
    "skew",
    "corners",
    "opacity",
  ] as const)("%s starts with every param at its initial", (type) => {
    const initials = Object.fromEntries(
      Object.entries(PARAMS[type]).map(([name, { initial }]) => [
        name,
        initial,
      ]),
    );
    expect<unknown>(createNode.execute(type, { x: 0, y: 0 }).data).toEqual(
      initials,
    );
  });

  test("an isolate channel starts on red", () => {
    expect(createNode.execute("channel", { x: 0, y: 0 }).data).toEqual({
      channel: "red",
    });
  });

  test.each(["matrix", "fill", "tint"] as const)(
    "%s starts with its INITIAL_DATA",
    (type) => {
      expect<unknown>(createNode.execute(type, { x: 0, y: 0 }).data).toEqual(
        INITIAL_DATA[type],
      );
    },
  );

  test("two homographies don't share one matrix array", () => {
    const a = createNode.execute("matrix", { x: 0, y: 0 });
    const b = createNode.execute("matrix", { x: 0, y: 0 });
    expect((a.data as { matrix: number[] }).matrix).not.toBe(
      (b.data as { matrix: number[] }).matrix,
    );
  });

  // every menu node, dropped as is, is a valid graph node — the server accepts it
  test.each(MENU_NODE_TYPES)("a dropped %s passes the contract", (type) => {
    const nodes = [createNode.execute(type, { x: 0, y: 0 })];
    expect(() => toGraph(nodes, [])).not.toThrow();
  });

  test("a value and a factor start with their own number", () => {
    expect(createNode.execute("value", { x: 0, y: 0 }).data).toEqual({
      value: 0,
    });
    expect(createNode.execute("factor", { x: 0, y: 0 }).data).toEqual({
      factor: 0.5,
    });
  });
});
