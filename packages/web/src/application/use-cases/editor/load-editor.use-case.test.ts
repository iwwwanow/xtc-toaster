import { describe, expect, test } from "bun:test";
import type { FlowRoot } from "../../entities";
import type { PersistRepository } from "../../repositories";
import { LoadEditorUseCase } from "./load-editor.use-case";

const flow = (x = 0): FlowRoot => ({
  nodes: [{ id: "out", type: "output", position: { x, y: 0 }, data: {} }],
  edges: [],
  groups: [],
  export: {},
});

const persist = (saved: FlowRoot | null) => {
  const calls: string[] = [];
  const repository: PersistRepository = {
    load() {
      calls.push("load");
      return saved;
    },
    save() {},
  };
  return { repository, calls };
};

describe("loadEditor", () => {
  test("the port's toast is the editor's to open with", () => {
    const saved = flow(4);
    const { repository, calls } = persist(saved);
    expect(new LoadEditorUseCase(repository).execute()).toBe(saved);
    expect(calls).toEqual(["load"]);
  });

  test("nothing to open → null, the caller starts from the default toast", () => {
    const { repository } = persist(null);
    expect(new LoadEditorUseCase(repository).execute()).toBeNull();
  });
});
