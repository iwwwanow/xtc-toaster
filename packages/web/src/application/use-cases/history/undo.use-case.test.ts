import { describe, expect, test } from "bun:test";
import type { FlowRoot } from "../../entities";
import type { EditorRepository, HistoryRepository } from "../../repositories";
import { UndoUseCase } from "./undo.use-case";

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

const history = (previous: FlowRoot | null) => {
  const calls: string[] = [];
  const settled: FlowRoot[] = [];
  const repository: HistoryRepository = {
    canUndo: previous !== null,
    canRedo: false,
    record() {
      return false;
    },
    undo() {
      calls.push("undo");
      return previous;
    },
    redo() {
      return null;
    },
    settle(next) {
      calls.push("settle");
      settled.push(next);
    },
    reset() {},
  };
  return { repository, calls, settled };
};

describe("undo", () => {
  test("the state the port gives is written as the editor's", () => {
    const edit = editor(flow(2));
    const { repository } = history(flow(1));
    expect(new UndoUseCase(edit.repository, repository).execute()).toBe(true);
    expect(edit.written()).toEqual(flow(1));
  });

  test("the written state is settled after the write — its echo is no new step", () => {
    const edit = editor(flow(2));
    const { repository, calls, settled } = history(flow(1));
    new UndoUseCase(edit.repository, repository).execute();
    expect(calls).toEqual(["undo", "settle"]);
    expect(settled[0]).toBe(edit.written());
  });

  test("nothing to undo — the editor is untouched", () => {
    const start = flow(2);
    const edit = editor(start);
    const { repository, calls } = history(null);
    expect(new UndoUseCase(edit.repository, repository).execute()).toBe(false);
    expect(edit.written()).toBe(start);
    expect(calls).toEqual(["undo"]);
  });
});
