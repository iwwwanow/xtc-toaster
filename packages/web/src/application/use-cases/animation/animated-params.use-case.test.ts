import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { AnimationTrack, ToastGraph } from "@xtc-toaster/contract";
import { AnimatedParamsUseCase } from "./animated-params.use-case";

const animatedParams = new AnimatedParamsUseCase();

const animatedGraph = (
  keys: AnimationTrack["keys"],
  linked = true,
): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "m", type: "move", data: { x: 1, y: 2 } },
    {
      id: "a",
      type: "animation",
      data: { fps: 24, frames: 2, tracks: [{ id: "t", keys }] },
    },
    { id: "out", type: "output", data: {} },
  ],
  edges: [
    { id: "1", source: "in", target: "m" },
    { id: "2", source: "m", target: "out" },
    ...(linked
      ? [
          {
            id: "3",
            source: "m",
            sourceHandle: "x",
            target: "a",
            targetHandle: "t",
          },
        ]
      : []),
  ],
});

describe("animatedParams", () => {
  test("an export needs a linked track with keys", () => {
    expect(animatedParams.execute(animatedGraph([{ frame: 5, value: 3 }]))).toBe(
      true,
    );
    expect(animatedParams.execute(animatedGraph([]))).toBe(false);
    expect(
      animatedParams.execute(animatedGraph([{ frame: 5, value: 3 }], false)),
    ).toBe(false);
    expect(
      animatedParams.execute({
        ...animatedGraph([]),
        nodes: animatedGraph([]).nodes.filter(({ type }) => type !== "animation"),
      }),
    ).toBe(false);
  });
});
