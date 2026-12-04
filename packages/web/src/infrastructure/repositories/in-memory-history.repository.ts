import type { FlowRoot, HistoryRepository } from "../../application";
import { fromSaved, toSaved } from "./local-storage-persist.repository";

const HISTORY_LIMIT = 100;

// A state as persist saves it — the graph, the export settings, where the nodes stand. The same editor state written
// twice (a re-render, an undo's echo) serializes the same, which is what makes it no step
const saved = ({ nodes, edges, groups, export: settings }: FlowRoot) =>
  toSaved(nodes, edges, settings, groups);

// The editor's steps, in memory: undo walks back through the states, redo forward; a new state drops the steps forward.
// A state is kept as the string persist saves, so one string is both a step and a reload — kept off the runes: only the
// store mirrors `canUndo` / `canRedo` for the buttons
export class InMemoryHistoryRepository implements HistoryRepository {
  private past: string[] = [];
  private future: string[] = [];
  private current: string;

  constructor(flow: FlowRoot, private readonly limit = HISTORY_LIMIT) {
    this.current = saved(flow);
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }

  record(flow: FlowRoot): boolean {
    const snapshot = saved(flow);
    if (snapshot === this.current) return false;
    this.past.push(this.current);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
    this.current = snapshot;
    return true;
  }

  undo(): FlowRoot | null {
    const previous = this.past.pop();
    if (previous === undefined) return null;
    this.future.push(this.current);
    this.current = previous;
    return this.read(previous);
  }

  redo(): FlowRoot | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(this.current);
    this.current = next;
    return this.read(next);
  }

  settle(flow: FlowRoot) {
    this.current = saved(flow);
  }

  reset(flow: FlowRoot) {
    this.past = [];
    this.future = [];
    this.current = saved(flow);
  }

  // a state that doesn't parse is no step to show — the editor stays as it is
  private read(text: string): FlowRoot | null {
    const flow = fromSaved(text);
    if (!flow) return null;
    return {
      nodes: flow.nodes,
      edges: flow.edges,
      groups: flow.groups ?? [],
      export: flow.export ?? {},
    };
  }
}
