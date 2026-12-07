import type { EditorRepository, HistoryRepository } from "../../repositories";

// The editor goes back a step: the state before the last edit is written to the editor repository. The write may read
// back a bit differently (the order of fields) — it is settled as the current one, so its echo isn't a new step and the
// steps forward stay. false — nothing to undo
export class UndoUseCase {
  constructor(
    private readonly editor: EditorRepository,
    private readonly history: HistoryRepository,
  ) {}

  execute(): boolean {
    const flow = this.history.undo();
    if (flow === null) return false;
    this.editor.write(flow);
    this.history.settle(this.editor.flow);
    return true;
  }
}
