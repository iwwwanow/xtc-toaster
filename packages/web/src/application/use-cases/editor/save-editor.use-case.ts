import type { EditorRepository, PersistRepository } from "../../repositories";

// The editor survives a reload: the toast on screen is handed to the persist port as it is — the whole toast, every
// level. When the write happens (the 300 ms pause after an edit) is the presentation's business
export class SaveEditorUseCase {
  constructor(
    private readonly editor: EditorRepository,
    private readonly persist: PersistRepository,
  ) {}

  execute(): void {
    this.persist.save(this.editor.flow);
  }
}
