import type { HistoryRepository } from "../../../application";
import { RecordStepUseCase, RedoUseCase, UndoUseCase } from "../../../application";
import type { Session } from "./editor.store.svelte";

// Undo / redo: whole-toast states, a step once an edit settles. The store only mirrors canUndo / canRedo; the
// repository holds the steps.
export class HistoryState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }
  readonly history: HistoryRepository;
  private readonly recordStepUseCase: RecordStepUseCase;
  private readonly undoUseCase: UndoUseCase;
  private readonly redoUseCase: RedoUseCase;

  constructor(session: Session) {
    this.store = session;
    this.history = session.history;
    this.recordStepUseCase = new RecordStepUseCase(session.repository, this.history);
    this.undoUseCase = new UndoUseCase(session.repository, this.history);
    this.redoUseCase = new RedoUseCase(session.repository, this.history);
    this.syncHistory();
  }

  canUndo = $state(false);
  canRedo = $state(false);

  syncHistory() {
    this.canUndo = this.history.canUndo;
    this.canRedo = this.history.canRedo;
  }

  // the history starts over from what's on screen — dev's debug toast / picture on open aren't edits to undo
  restartHistory() {
    this.history.reset(this.session.repository.flow);
    this.syncHistory();
  }

  // a replaced graph (import, clear) is one step: the arrange that follows it (Editor) goes into that step
  amendHistory() {
    this.history.settle(this.session.repository.flow);
  }

  // an edit has settled — a step back to before it
  recordHistory() {
    if (this.recordStepUseCase.execute()) this.syncHistory();
  }

  undo() {
    this.step(this.undoUseCase);
  }

  redo() {
    this.step(this.redoUseCase);
  }

  // not during an export or an upload — the editor is locked then. An edit still settling is a step of its own,
  // so an undo right after it takes back that edit, not the one before
  private step(move: UndoUseCase | RedoUseCase) {
    if (this.session.export.exporting !== null || this.session.io.uploading) return;
    this.recordHistory();
    if (move.execute()) this.session.flow.keepLevels();
    this.syncHistory();
  }
}
