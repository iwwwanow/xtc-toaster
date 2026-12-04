import type { FlowRoot } from "../entities";

// The editor's undo history: whole-toast states, one per settled edit — what persist saves (the graph, the export
// settings, where the nodes stand). Selection, the view and the playhead never make a step.
//
// The repository holds the states; a use case reads the editor and asks it to record, or takes the state a step back and
// writes it to the editor (use-cases/history). A state is the whole `FlowRoot`, the snapshot format itself is the
// adapter's business.
export interface HistoryRepository {
  /** a step back is there */
  readonly canUndo: boolean;
  /** a step forward is there */
  readonly canRedo: boolean;
  /** the editor moved to `flow`: the state before it becomes a step back, the steps forward are gone. false — the same
   * state again (a re-render, an undo's own echo), no step */
  record(flow: FlowRoot): boolean;
  /** the state to show, or null — nothing to undo; it becomes the current one */
  undo(): FlowRoot | null;
  /** ditto forward */
  redo(): FlowRoot | null;
  /** the state an undo / redo was written as — the editor may keep it a bit differently (the order of fields); settling
   * it as the current one stops its echo from looking like a new edit */
  settle(flow: FlowRoot): void;
  /** starts over from the state on screen — dev's debug toast / picture on open aren't edits to undo */
  reset(flow: FlowRoot): void;
}
