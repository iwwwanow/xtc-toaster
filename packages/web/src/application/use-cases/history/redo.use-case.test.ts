import { describe, expect, test } from "bun:test";
import type { FlowRoot } from "../../entities";
import type { EditorRepository, HistoryRepository } from "../../repositories";
import { RedoUseCase } from "./redo.use-case";

const flow = (x = 0): FlowRoot => ({
  nodes: [{ id: "out", type: "output", position: { x, y: 0 }, data: {} }],
  edges: [],
  groups: [],
  export: {},
});

const editor = (initial: FlowRoot) => {
  let current = initial;
  const repository: EditorRepository = {
    get flow() {
      return current;
    },
    write(next) {
      current = next;
    },
    get export() {
      return current.export ?? {};
    },
    writeExport(settings) {
      current = { ...current, export: settings };
    },
  };
  return { repository, written: () => current };
};

const history = (next: FlowRoot | null) => {
  const calls: string[] = [];
  const settled: FlowRoot[] = [];
  const repository: HistoryRepository = {
    canUndo: false,
    canRedo: next !== null,
    record() {
      return false;
    },
    undo() {
      return null;
    },
    redo() {
      calls.push("redo");
      return next;
    },
    settle(state) {
      calls.push("settle");
      settled.push(state);
    },
    reset() {},
  };
  return { repository, calls, settled };
};

describe("redo", () => {
  test("the state the port gives is written as the editor's", () => {
    const edit = editor(flow(1));
    const { repository } = history(flow(2));
    expect(new RedoUseCase(edit.repository, repository).execute()).toBe(true);
    expect(edit.written()).toEqual(flow(2));
  });

  test("the written state is settled after the write — its echo is no new step", () => {
    const edit = editor(flow(1));
    const { repository, calls, settled } = history(flow(2));
    new RedoUseCase(edit.repository, repository).execute();
    expect(calls).toEqual(["redo", "settle"]);
    expect(settled[0]).toBe(edit.written());
  });

  test("nothing to redo — the editor is untouched", () => {
    const start = flow(1);
    const edit = editor(start);
    const { repository, calls } = history(null);
    expect(new RedoUseCase(edit.repository, repository).execute()).toBe(false);
    expect(edit.written()).toBe(start);
    expect(calls).toEqual(["redo"]);
  });
});
