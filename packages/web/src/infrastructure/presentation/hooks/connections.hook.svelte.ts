import { useConnection, useSvelteFlow, useUpdateNodeInternals } from "@xyflow/svelte";
import type { Connection, Edge, Node, OnConnectEnd } from "@xyflow/svelte";
import { tick, untrack } from "svelte";
import { LinkOntoNodeUseCase } from "web/application";
import type { Link } from "web/application";
import { pointOf } from "../utils";
import type { Session } from "../state";

const linkOntoNode = new LinkOntoNodeUseCase();

// Wires: what xyflow would let go (a cycle, a link into the input are refused), the link itself written through the
// session in one step, and a wire let go over a node's frame — into its input rather than nowhere.
export const useConnections = (element: () => HTMLElement | undefined, session: Session): Connections =>
  new Connections(element, session);

class Connections {
  // the link end being moved — a wire let go over a node goes into it, not into a new link
  #reconnecting: string | undefined;

  readonly #element: () => HTMLElement | undefined;
  readonly #session: Session;
  readonly #flow = useSvelteFlow<Node, Edge>();
  readonly #connection = useConnection();
  readonly #updateNodeInternals = useUpdateNodeInternals();

  constructor(element: () => HTMLElement | undefined, session: Session) {
    this.#element = element;
    this.#session = session;

    // while a pixel wire is dragged — a new one or a moved end — the node it would go into is highlighted (app.css,
    // [data-drop]); not when xyflow has a handle in reach that takes it — that one wins
    $effect(() => {
      const { inProgress, isValid, fromHandle, pointer } = this.#connection.current;
      const flowElement = this.#element();
      if (!inProgress || isValid || fromHandle.type !== "source" || fromHandle.id || !flowElement) {
        this.#session.dropNode = null;
        return;
      }
      // the pointer is relative to the flow's box — this wrapper's, the flow fills it
      const { left, top } = flowElement.getBoundingClientRect();
      this.#session.dropNode = untrack(() =>
        this.#pixelWireOnto(left + pointer.x, top + pointer.y, fromHandle.nodeId, this.#reconnecting),
      );
    });

    // the node a pixel wire would go into, and the row of it, marked while the wire is over them
    $effect(() => {
      const at = this.#session.dropNode;
      if (!at) return;
      const node = document.querySelector(`.svelte-flow__node[data-id="${CSS.escape(at.node)}"]`);
      const row = at.link.targetHandle && node?.querySelector(`[data-row="${CSS.escape(at.link.targetHandle)}"]`);
      const marked = [node, row].filter((element): element is Element => !!element);
      for (const element of marked) element.setAttribute("data-drop", "");
      return () => marked.forEach((element) => element.removeAttribute("data-drop"));
    });
  }

  // A pixel wire let go over a node's frame, not on a handle, goes into its input (linkOntoNode); the node (and the
  // layers row) under the pointer — the topmost element there, so a panel over a node hides it
  #pixelWireOnto = (x: number, y: number, source: string, keep?: string): { node: string; link: Link } | null => {
    const top = document.elementFromPoint(x, y);
    const node = top?.closest<HTMLElement>(".svelte-flow__node")?.dataset.id;
    if (!top || !node) return null;
    const row = top.closest<HTMLElement>("[data-row]")?.dataset.row ?? null;
    const link = linkOntoNode.execute(this.#session.nodes, this.#session.edges, source, node, row, keep, this.#session.scope);
    return link && { node, link };
  };

  // what xyflow would let go is checked here — a cycle, a link into the input, … are refused; the link itself, what it
  // takes from the target and what it seeds are one write in onconnect / onreconnect
  onbeforeconnect = (connection: Connection) => (this.#session.canConnect(connection) ? connection : null);
  onbeforereconnect = (edge: Edge) => (this.#session.canConnect(edge) ? edge : null);
  isValidConnection = (connection: Edge | Connection) => this.#session.canConnect(connection);

  // the link xyflow made in its own copy — the repository's is written here, with an id of its own (one step)
  onconnect = (connection: Connection) => this.#session.connectLink(connection);
  onreconnect = (edge: Edge, connection: Connection) => this.#session.connectLink(connection, edge.id);

  // a pixel wire let go over a node's frame → into its input; a param's wire let go over `+ track` (no handle took
  // it) → a new track linked to that param
  onconnectend: OnConnectEnd = (event, state) => {
    this.#session.dropNode = null;
    const from = state.fromHandle;
    const point = pointOf(event);
    if (state.isValid || from?.type !== "source" || !point) return;
    if (!from.id) {
      const onto = this.#pixelWireOnto(point.clientX, point.clientY, from.nodeId);
      if (onto) this.#session.linkOntoNode(onto.link);
      return;
    }
    if (!document.elementFromPoint(point.clientX, point.clientY)?.closest("[data-track-drop]")) return;
    const link = this.#session.addLinkedTrack(from.nodeId, from.id);
    if (!link) return;
    // the track's handle is mounted (tick), measured — updateNodeInternals runs in a requestAnimationFrame of its
    // own, queued first — then linked
    void tick().then(() => {
      this.#updateNodeInternals(link.target);
      requestAnimationFrame(() => this.#session.linkTrack(link));
    });
  };

  // a link end moved: let go over a node's frame — into its input, like a new wire; into empty space — unlink
  onreconnectstart = (_: unknown, edge: Edge) => {
    this.#reconnecting = edge.id;
  };
  onreconnectend = (event: MouseEvent | TouchEvent, edge: Edge, _: unknown, { isValid }: { isValid: boolean | null }) => {
    this.#reconnecting = undefined;
    this.#session.dropNode = null;
    if (isValid) return;
    const point = pointOf(event);
    const onto = point && !edge.sourceHandle ? this.#pixelWireOnto(point.clientX, point.clientY, edge.source, edge.id) : null;
    if (onto) this.#session.linkOntoNode(onto.link, edge.id);
    else this.#session.unlink(edge.id);
  };
}
