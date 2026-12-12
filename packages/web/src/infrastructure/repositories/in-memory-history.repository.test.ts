import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphNode, ToastGraph } from "@xtc-toaster/contract";
import { FlowMapper } from "web/application";
import type { FlowRoot } from "web/application";
import { InMemoryHistoryRepository } from "./in-memory-history.repository";
import { toSaved } from "./local-storage-persist.repository";

// in → nz → out; the node moved — a state of the editor the toast alone doesn't hold
const toast = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "nz", type: "colorNoise", data: { deviationCoefficient: 0.5 } },
    { id: "out", type: "output", data: {} },
  ] as GraphNode[],
  edges: [
    { id: "in-nz", source: "in", target: "nz" },
    { id: "nz-out", source: "nz", target: "out" },
  ],
});

const flow = (x = 0): FlowRoot => {
  const { nodes, edges, groups, export: settings } = FlowMapper.toFlow(toast());
  return {
    nodes: nodes.map((node) => (node.id === "nz" ? { ...node, position: { x, y: 0 } } : node)),
    edges,
    groups: groups ?? [],
    export: settings ?? {},
  };
};
// what the repository compares and hands back — the same text persist saves
const saved = ({ nodes, edges, groups, export: settings }: FlowRoot) =>
  toSaved(nodes, edges, settings, groups);

describe("InMemoryHistoryRepository", () => {
  test("the start is no step: nothing to undo or redo", () => {
    const history = new InMemoryHistoryRepository(flow());
    expect([history.canUndo, history.canRedo]).toEqual([false, false]);
    expect(history.undo()).toBeNull();
    expect(history.redo()).toBeNull();
  });

  test("undo walks back, redo forward, each to the edge", () => {
    const history = new InMemoryHistoryRepository(flow(0));
    history.record(flow(1));
    history.record(flow(2));
    expect(saved(history.undo()!)).toBe(saved(flow(1)));
    expect(saved(history.undo()!)).toBe(saved(flow(0)));
    expect(history.undo()).toBeNull();
    expect(saved(history.redo()!)).toBe(saved(flow(1)));
    expect(saved(history.redo()!)).toBe(saved(flow(2)));
    expect(history.redo()).toBeNull();
  });

  test("the same state again is no step", () => {
    const history = new InMemoryHistoryRepository(flow(0));
    expect(history.record(flow(0))).toBe(false);
    expect(history.record(flow(1))).toBe(true);
    expect(history.record(flow(1))).toBe(false);
    expect(saved(history.undo()!)).toBe(saved(flow(0)));
    expect(history.canUndo).toBe(false);
  });

  test("a new edit after an undo drops the steps forward", () => {
    const history = new InMemoryHistoryRepository(flow(0));
    history.record(flow(1));
    history.undo();
    history.record(flow(2));
    expect(history.canRedo).toBe(false);
    expect(saved(history.undo()!)).toBe(saved(flow(0)));
  });

  test("a settled state is the current one — no new step, redo still there", () => {
    const history = new InMemoryHistoryRepository(flow(0));
    history.record(flow(1));
    history.undo();
    history.settle(flow(0));
    expect(history.record(flow(0))).toBe(false);
    expect(saved(history.redo()!)).toBe(saved(flow(1)));
  });

  test("keeps the last `limit` steps back", () => {
    const history = new InMemoryHistoryRepository(flow(0), 3);
    for (const x of [1, 2, 3, 4, 5]) history.record(flow(x));
    expect(
      [history.undo(), history.undo(), history.undo(), history.undo()].map(
        (state) => state && saved(state),
      ),
    ).toEqual([saved(flow(4)), saved(flow(3)), saved(flow(2)), null]);
  });

  test("reset starts over from the state on screen", () => {
    const history = new InMemoryHistoryRepository(flow(0));
    history.record(flow(1));
    history.undo();
    history.reset(flow(2));
    expect([history.canUndo, history.canRedo]).toEqual([false, false]);
    expect(history.record(flow(2))).toBe(false);
  });

  test("a group's inside and the export settings are part of a step", () => {
    const grouped = (name: string): FlowRoot => {
      const { nodes, edges, groups, export: settings } = FlowMapper.toFlow({
        ...toast(),
        groups: [
          {
            id: "g1",
            name,
            nodes: [
              { id: "gi", type: "groupInput", data: { rows: [] } },
              { id: "go", type: "groupOutput", data: {} },
            ] as GraphNode[],
            edges: [{ id: "gi-go", source: "gi", target: "go" }],
          },
        ],
        export: { format: "mp4" },
      });
      return { nodes, edges, groups: groups ?? [], export: settings ?? {} };
    };
    const history = new InMemoryHistoryRepository(grouped("a"));
    history.record(grouped("b"));
    const back = history.undo()!;
    expect(saved(back)).toBe(saved(grouped("a")));
    expect(back.export).toEqual({ format: "mp4" });
    expect(back.groups[0]?.name).toBe("a");
  });
});
