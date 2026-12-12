import { Position, useNodesInitialized, useSvelteFlow } from "@xyflow/svelte";
import type { Edge, Node, Viewport } from "@xyflow/svelte";
import { tick, untrack } from "svelte";
import { arrange as layout } from "./arrange.hook";
import type { ArrangeHandle, ArrangeNode } from "./arrange.hook";
import type { Session } from "../state";

// xyflow's default 0.5 can't frame a big toast (degas: 26 nodes) — fitView stops at it
const MIN_ZOOM = 0.1;

// The canvas: «arrange» over the measured nodes, the viewport each level is left at, and the zoom policy. The effects
// run from the editor's init — the hook is built there.
export const useCanvas = (session: Session): Canvas => new Canvas(session);

class Canvas {
  readonly minZoom = MIN_ZOOM;

  // a replaced graph is arranged once xyflow has measured it; true while that is still to happen
  arrangePending = $state(false);

  readonly #session: Session;
  readonly #flow = useSvelteFlow<Node, Edge>();
  readonly #measured = useNodesInitialized();
  readonly #viewports = new Map<string | null, Viewport>();
  #shownLevel: string | null = null;

  constructor(session: Session) {
    this.#session = session;

    // a replaced graph (import, ?toast=, clear) is arranged once xyflow has measured its nodes, then shown whole,
    // like on page open. The node list is read so a replace that came while nodesInitialized stayed true still
    // reruns it; arrange untracked — it reads and writes the nodes
    $effect(() => {
      if (this.#session.replaced > 0) this.arrangePending = true;
    });
    $effect(() => {
      void this.#session.nodes;
      if (!this.arrangePending || !this.#measured.current) return;
      untrack(() => {
        this.arrangePending = false;
        void this.arrange().then((done) => {
          if (done) this.#session.amendHistory();
          else this.arrangePending = true;
        });
      });
    });

    // Each level (the root, a group's inside) keeps its own view: going into a group shows it as it was left, or whole
    // the first time; back at the root — where it was. The viewport lives in the editor, not in the toast
    $effect(() => {
      const level = this.#session.openGroup?.id ?? null;
      untrack(() => {
        if (level === this.#shownLevel) return;
        this.#viewports.set(this.#shownLevel, this.#flow.getViewport());
        this.#shownLevel = level;
        const saved = this.#viewports.get(level);
        // the level's nodes are mounted first; fitView waits for them to be measured
        void tick().then(() => (saved ? this.#flow.setViewport(saved) : this.#flow.fitView({ maxZoom: 1 })));
      });
    });
  }

  // elk needs the real sizes and handle positions — only measured nodes have them; false — not all measured yet
  async arrange(): Promise<boolean> {
    const boxes: ArrangeNode[] = [];
    for (const { id } of this.#session.nodes) {
      const node = this.#flow.getInternalNode(id);
      const { width, height } = node?.measured ?? {};
      if (!node || !width || !height) return false;
      const { source, target } = node.internals.handleBounds ?? {};
      const handles = (type: ArrangeHandle["type"], bounds: typeof source): ArrangeHandle[] =>
        (bounds ?? []).map(({ id, position, y, height }) => ({
          id: id ?? null,
          type,
          side: position === Position.Left ? "left" : "right",
          y: y + height / 2,
        }));
      boxes.push({ id, width, height, handles: [...handles("source", source), ...handles("target", target)] });
    }
    try {
      const at = await layout(boxes, this.#session.edges);
      this.#session.moveNodes(
        this.#session.nodes.flatMap((node) => {
          const position = at.get(node.id);
          return position ? [{ id: node.id, position }] : [];
        }),
      );
    } catch (error) {
      console.error("arrange failed", error); // the layout stays as it was
    }
    await tick();
    await this.#flow.fitView({ maxZoom: 1 });
    return true;
  }
}
