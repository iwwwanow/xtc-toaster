import { useSvelteFlow } from "@xyflow/svelte";
import type { Node } from "@xyflow/svelte";
import { untrack } from "svelte";
import { isFixed } from "web/application";
import type { Session } from "../state";

// Over the selected nodes: the selection, what it may do (a group of it, or one instance's ungroup / open) and the
// reason a refused group gave. `useSelectionToolbar(session)` returns the one instance the markup reads; the flow's
// context is needed for the nodes' measures (the aggregate holds no sizes), so the hook is made in the component.
export const useSelectionToolbar = (session: Session): SelectionToolbar => new SelectionToolbar(session);

class SelectionToolbar {
  readonly #session: Session;
  readonly #flow = useSvelteFlow<Node>();

  constructor(session: Session) {
    this.#session = session;
    // the reason belongs to the selection it was refused for
    $effect(() => {
      void this.ids.join();
      untrack(() => (this.#session.groupError = null));
    });
  }

  get selected() {
    return this.#session.selectedNodes;
  }
  get ids() {
    return this.selected.map(({ id }) => id);
  }
  get instance() {
    const selected = this.selected;
    return selected.length === 1 && selected[0]!.type === "group" ? selected[0] : undefined;
  }
  get canGroup() {
    return this.selected.some(({ type }) => !isFixed(type));
  }
  get shown() {
    return this.ids.length > 0 && !this.#session.dragging && (this.canGroup || this.instance !== undefined);
  }

  // the group makes its box from what xyflow measured the selected nodes at
  group = () =>
    this.#session.groupSelected(
      this.ids,
      new Map(
        this.ids.map((id) => {
          const { width, height } = this.#flow.getInternalNode(id)?.measured ?? {};
          return [id, { width, height }];
        }),
      ),
    );

  ungroup = (id: string) => this.#session.ungroup(id);

  open = (group: string) => this.#session.openView(group);
}
