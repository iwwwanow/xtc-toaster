import { describe, expect, test } from "bun:test";
import type { FlowRoot } from "../../entities";
import type { EditorRepository, PersistRepository } from "../../repositories";
import { SaveEditorUseCase } from "./save-editor.use-case";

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

const persist = () => {
  const saved: FlowRoot[] = [];
  const repository: PersistRepository = {
    load() {
      return null;
    },
    save(next) {
      saved.push(next);
    },
  };
  return { repository, saved };
};

describe("saveEditor", () => {
  test("the editor's whole toast goes to the port", () => {
    const editorRepository = editor(flow(3));
    const { repository, saved } = persist();
    new SaveEditorUseCase(editorRepository, repository).execute();
    expect(saved).toEqual([editorRepository.flow]);
  });

  test("every call writes — the port decides what the same state again means", () => {
    const editorRepository = editor(flow());
    const { repository, saved } = persist();
    const save = new SaveEditorUseCase(editorRepository, repository);
    save.execute();
    save.execute();
    expect(saved).toHaveLength(2);
  });
});
