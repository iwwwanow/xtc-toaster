import type { FlowRoot } from "../entities";

// The editor survives a reload: the whole toast as it was left — the graph with its picture, the group definitions, the
// export settings and where the nodes stand (a group's inside too). UI state — selection, the open group, the playhead —
// is not saved; it is not the toast's.
//
// The adapter owns the storage and the format: what is written, what a saved toast must pass to come back, and what a
// missing or broken save means. A use case only hands the current toast over or asks for it back.
export interface PersistRepository {
  /** the toast as it was last saved; null — nothing saved, or nothing to open (the default toast) */
  load(): FlowRoot | null;
  /** the whole toast, every level */
  save(flow: FlowRoot): void;
}
