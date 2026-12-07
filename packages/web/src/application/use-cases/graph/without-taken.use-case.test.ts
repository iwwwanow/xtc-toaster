import { describe, expect, test } from "bun:test";
import type { FlowEdge } from "../../entities";
import { WithoutTakenUseCase } from "./without-taken.use-case";

const withoutTaken = new WithoutTakenUseCase();
const ids = (edges: FlowEdge[]) => edges.map(({ id }) => id);

// in → nz → cmp:top, in → cmp:bottom, cmp → out
const fanOut = () => [
  { id: "in-nz", source: "in", target: "nz" },
  { id: "nz-cmp", source: "nz", target: "cmp", targetHandle: "top" },
  { id: "in-cmp", source: "in", target: "cmp", targetHandle: "bottom" },
  { id: "cmp-out", source: "cmp", target: "out" },
];
const link = (
  source: string,
  target: string,
  targetHandle: string | null = null,
) => ({ source, target, targetHandle });

describe("drawing links", () => {
  test("a new link frees its target handle — other rows keep theirs", () => {
    expect(ids(withoutTaken.execute(fanOut(), link("nz", "cmp", "bottom")))).toEqual([
      "in-nz",
      "nz-cmp",
      "cmp-out",
    ]);
    expect(ids(withoutTaken.execute(fanOut(), link("in", "nz")))).toEqual([
      "nz-cmp",
      "in-cmp",
      "cmp-out",
    ]);
  });

  test("a moved link stays — only the one it lands on goes", () => {
    const moved = {
      id: "nz-cmp",
      source: "nz",
      target: "cmp",
      targetHandle: "bottom",
    };
    expect(ids(withoutTaken.execute(fanOut(), moved, "nz-cmp"))).toEqual([
      "in-nz",
      "nz-cmp",
      "cmp-out",
    ]);
  });
});

describe("param links into tracks", () => {
  // in → m → out, move.x into track t1
  const animated = () => [
    { id: "1", source: "in", target: "m" },
    { id: "2", source: "m", target: "out" },
    { id: "3", source: "m", sourceHandle: "x", target: "a", targetHandle: "t1" },
  ];

  test("a param already linked moves to the new track, the old link goes", () => {
    const connection = {
      source: "m",
      sourceHandle: "x",
      target: "a",
      targetHandle: "t2",
    };
    expect(ids(withoutTaken.execute(animated(), connection))).toEqual(["1", "2"]);
    // moved by its end: it stays, it isn't taken by itself
    expect(ids(withoutTaken.execute(animated(), connection, "3"))).toEqual([
      "1",
      "2",
      "3",
    ]);
  });

  test("another param's link stays", () => {
    const connection = {
      source: "m",
      sourceHandle: "y",
      target: "a",
      targetHandle: "t2",
    };
    expect(ids(withoutTaken.execute(animated(), connection))).toEqual([
      "1",
      "2",
      "3",
    ]);
  });
});

describe("param links into a value", () => {
  // move.x already wired into the value
  const values = () => [
    { id: "x-v", source: "mv", sourceHandle: "x", target: "v" },
  ];
  const param = (source: string, sourceHandle: string, target: string) => ({
    source,
    sourceHandle,
    target,
    targetHandle: null,
  });

  test("a second param joins the first — the value's input takes many", () => {
    expect(ids(withoutTaken.execute(values(), param("rt", "angle", "v")))).toContain(
      "x-v",
    );
  });

  test("the same param into another value moves there", () => {
    expect(
      ids(withoutTaken.execute(values(), param("mv", "x", "v2"))),
    ).not.toContain("x-v");
  });

  test("a factor takes params the same way: one place per param", () => {
    const joined = [{ id: "x-f", source: "mv", sourceHandle: "x", target: "f" }];
    expect(
      ids(withoutTaken.execute(joined, param("rt", "angle", "f"))),
    ).toContain("x-f");
  });
});
