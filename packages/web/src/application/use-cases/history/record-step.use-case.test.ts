import { describe, expect, test } from "bun:test";
import type { FlowRoot } from "../../entities";
import type { EditorRepository, HistoryRepository } from "../../repositories";
import { RecordStepUseCase } from "./record-step.use-case";

const flow = (x = 0): FlowRoot => ({
  nodes: [{ id: "out", type: "output", position: { x, y: 0 }, data: {} }],
  edges: [],
  groups: [],
  export: {},
});

const editor = (initial: FlowRoot): EditorRepository => {
  let current = initial;
  return {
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
};

// a step is there unless the port says the state is the current one again
const history = (step: boolean) => {
  const recorded: FlowRoot[] = [];
  const repository: HistoryRepository = {
    canUndo: false,
    canRedo: false,
    record(next) {
      recorded.push(next);
      return step;
    },
    undo() {
      return null;
    },
    redo() {
      return null;
    },
    settle() {},
    reset() {},
  };
  return { repository, recorded };
};

describe("recordStep", () => {
  test("the editor's whole state goes to the port as a step", () => {
    const editorRepository = editor(flow(3));
    const { repository, recorded } = history(true);
    expect(
      new RecordStepUseCase(editorRepository, repository).execute(),
    ).toBe(true);
    expect(recorded).toEqual([editorRepository.flow]);
  });

  test("the same state again is no step", () => {
    const { repository } = history(false);
    expect(new RecordStepUseCase(editor(flow()), repository).execute()).toBe(
      false,
    );
  });
});
