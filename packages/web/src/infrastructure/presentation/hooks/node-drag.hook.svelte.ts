import { useSvelteFlow } from "@xyflow/svelte";
import type { Edge, Node } from "@xyflow/svelte";
import { drawnLinks, linksUnder, pointOf } from "../utils";
import type { Session } from "../state";

// what a node drag shows and changes outside the session: the action zone's element and the flags the markup binds
export type DragState = { zone?: HTMLElement; zonesShown: boolean; overZone: boolean };

// A node dragged over the canvas: the zone at the bottom it may be dropped into (DragZones), the link it may go into,
// and the copy Alt leaves behind. The drag itself is xyflow's; on let go it is written through the session.
export const useNodeDrag = (state: DragState, session: Session): NodeDrag => new NodeDrag(state, session);

class NodeDrag {
  readonly #state: DragState;
  readonly #session: Session;
  readonly #flow = useSvelteFlow<Node, Edge>();

  constructor(state: DragState, session: Session) {
    this.#state = state;
    this.#session = session;
  }

  // a node dragged alone over a link it may go into highlights it (LinkEdge), let go there it goes in: A → node → B.
  // The box is the node's, the paths are the drawn links' — the nearest to the node's center that takes the node
  #linkUnder = (node: Node | null, dragged: readonly Node[]): string | null => {
    if (!node || dragged.length !== 1) return null;
    const internal = this.#flow.getInternalNode(node.id);
    const { width, height } = internal?.measured ?? {};
    if (!internal || !width || !height) return null;
    // the event's node is where it is now — the internal node's position lags a move behind (no parent nodes here)
    const box = { ...node.position, width, height };
    return linksUnder(box, drawnLinks()).find((edgeId) => this.#session.canInsertOnLink(node.id, edgeId)) ?? null;
  };

  // a node drag's action zones at the bottom (DragZones): shown when something dragged can be deleted (not input /
  // output); let go over `delete` — deleted like a right click, the chain kept (ondelete). Over it no link is offered
  #onZone = (event: MouseEvent | TouchEvent) => {
    const point = pointOf(event);
    const box = this.#state.zone?.getBoundingClientRect();
    return (
      !!point && !!box && point.clientX >= box.left && point.clientX <= box.right && point.clientY >= box.top && point.clientY <= box.bottom
    );
  };

  // Alt held as the drag starts — a copy goes with the pointer, the original stays (leaveCopiesBehind); the drag, the
  // copy and a drop into a link are one step
  onnodedragstart = ({ event, nodes }: { event: MouseEvent | TouchEvent; nodes: Node[] }) => {
    this.#session.dragging = true;
    this.#state.zonesShown = nodes.some(({ deletable }) => deletable !== false);
    if (event.altKey) this.#session.leaveCopiesBehind(nodes.map(({ id }) => id));
  };

  onnodedrag = ({ event, targetNode, nodes }: { event: MouseEvent | TouchEvent; targetNode: Node | null; nodes: Node[] }) => {
    this.#state.overZone = this.#onZone(event);
    this.#session.dropLink = this.#state.overZone ? null : this.#linkUnder(targetNode, nodes);
  };

  onnodedragstop = ({ event, targetNode, nodes }: { event: MouseEvent | TouchEvent; targetNode: Node | null; nodes: Node[] }) => {
    const deleted = this.#state.zonesShown && this.#onZone(event);
    if (deleted) void this.#flow.deleteElements({ nodes });
    else {
      // xyflow moved the nodes in its own copy of the props — where it let them go is a write of its own
      this.#session.moveNodes(nodes.map(({ id, position }) => ({ id, position })));
      if (targetNode && this.#session.dropLink) this.#session.insertOnLink(targetNode.id, this.#session.dropLink);
    }
    this.#session.dropLink = null;
    this.#session.dragging = false;
    this.#state.zonesShown = false;
    this.#state.overZone = false;
  };
}
