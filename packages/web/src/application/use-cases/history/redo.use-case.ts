import type { EditorRepository, HistoryRepository } from "../../repositories";

// The editor goes forward a step: the state an undo took back is written to the editor repository and settled as the
// current one, so its echo isn't a new step. false — nothing to redo
export class RedoUseCase {
  constructor(
    private readonly editor: EditorRepository,
    private readonly history: HistoryRepository,
  ) {}

  execute(): boolean {
    const flow = this.history.redo();
    if (flow === null) return false;
    this.editor.write(flow);
    this.history.settle(this.editor.flow);
    return true;
  }
}
