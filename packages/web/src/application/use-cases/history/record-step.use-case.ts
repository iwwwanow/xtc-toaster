import type { EditorRepository, HistoryRepository } from "../../repositories";

// An edit has settled: the toast becomes a step back to before it. The state is read from the editor repository — the
// whole toast, every level; false — the same state again (a re-render), no step
export class RecordStepUseCase {
  constructor(
    private readonly editor: EditorRepository,
    private readonly history: HistoryRepository,
  ) {}

  execute(): boolean {
    return this.history.record(this.editor.flow);
  }
}
