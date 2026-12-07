import type { AnimationExport } from "@xtc-toaster/contract";
import type { FlowRoot } from "../entities";

// The editor's whole toast, every level: the root's nodes and links, the group definitions and the export settings.
// Selection, the open group, the playhead, a drag — UI state, the store's, not here.
//
// Only the repository changes the toast: a use case reads `flow`, computes and asks it to `write` / `writeExport`.
// The level on screen is a view of that state (levelIn / withLevel in entities), not a second copy.
export interface EditorRepository {
  /** the whole toast, every level — what history steps through and persist saves */
  readonly flow: FlowRoot;
  /** replaces the whole toast (import, clear, an undo, an arrange) */
  write(flow: FlowRoot): void;
  /** how render-animation writes the file; {} — the defaults */
  readonly export: AnimationExport;
  writeExport(settings: AnimationExport): void;
}
