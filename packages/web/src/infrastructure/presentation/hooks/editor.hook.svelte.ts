import { useSvelteFlow } from "@xyflow/svelte";
import type { Edge, Node } from "@xyflow/svelte";
import type { Session } from "../state";
import { useCanvas } from "./canvas.hook.svelte";
import { useConnections } from "./connections.hook.svelte";
import { useMenuDrop } from "./menu-drop.hook";
import { useNodeDrag } from "./node-drag.hook.svelte";
import type { DragState } from "./node-drag.hook.svelte";

// The editor's behaviour, out of the markup: the canvas (arrange, viewport), a node dropped from the menu, node drags
// and wires. `useEditor(session)` returns the one instance the component spreads into SvelteFlow; the reactive fields
// are read by the markup and bound back (`bind:zone`, `bind:this`), so they are fields of a class, not of an object.
export const useEditor = (session: Session): Editor => new Editor(session);

class Editor implements DragState {
  // a node drag's action zone (DragZones), whether the zones are shown and whether the pointer is over one
  zone = $state<HTMLElement>();
  zonesShown = $state(false);
  overZone = $state(false);
  // the wrapper the flow fills — a wire's pointer is relative to its box
  flowElement = $state<HTMLElement>();

  readonly #session: Session;
  readonly #flow = useSvelteFlow<Node, Edge>();
  readonly #canvas: ReturnType<typeof useCanvas>;
  readonly #menu: ReturnType<typeof useMenuDrop>;
  readonly #drag: ReturnType<typeof useNodeDrag>;
  readonly #wires: ReturnType<typeof useConnections>;

  constructor(session: Session) {
    this.#session = session;
    this.#canvas = useCanvas(session);
    this.#menu = useMenuDrop(session);
    this.#drag = useNodeDrag(this, session);
    this.#wires = useConnections(() => this.flowElement, session);
  }

  // every SvelteFlow prop the behaviour owns; `nodeTypes` / `edgeTypes` stay in the component — they are components
  get flow() {
    return {
      nodes: this.#session.flowNodes,
      edges: this.#session.flowEdges,
      fitView: true,
      fitViewOptions: { maxZoom: 1 },
      minZoom: this.#canvas.minZoom,
      connectionRadius: 40,
      deleteKey: ["Delete", "Backspace"],
      disableKeyboardA11y: true,
      onselectionchange: this.onselectionchange,
      onnodecontextmenu: this.onnodecontextmenu,
      ondelete: this.ondelete,
      onedgecontextmenu: this.onedgecontextmenu,
      onnodedragstart: this.#drag.onnodedragstart,
      onnodedrag: this.#drag.onnodedrag,
      onnodedragstop: this.#drag.onnodedragstop,
      onconnect: this.#wires.onconnect,
      onreconnect: this.#wires.onreconnect,
      onconnectend: this.#wires.onconnectend,
      onreconnectstart: this.#wires.onreconnectstart,
      onreconnectend: this.#wires.onreconnectend,
      onbeforeconnect: this.#wires.onbeforeconnect,
      onbeforereconnect: this.#wires.onbeforereconnect,
      isValidConnection: this.#wires.isValidConnection,
    };
  }

  // the wrapper's own drag & drop: a node from the left menu
  get ondragover() {
    return this.#menu.ondragover;
  }

  get ondrop() {
    return this.#menu.ondrop;
  }

  arrange = () => this.#canvas.arrange();

  onselectionchange = ({ nodes, edges }: { nodes: Node[]; edges: Edge[] }) =>
    this.#session.select({ nodes: nodes.map(({ id }) => id), edges: edges.map(({ id }) => id) });

  // right click deletes; input / output are deletable: false, deleteElements skips them
  onnodecontextmenu = ({ node, event }: { node: Node; event: MouseEvent }) => {
    event.preventDefault();
    void this.#flow.deleteElements({ nodes: [node] });
  };

  // a deleted node linked on both sides keeps the chain: A → node → B becomes A → B (session.remove). xyflow has
  // dropped the nodes and their edges from its own copy; the store writes the delete to the repository — one step
  ondelete = ({ nodes, edges }: { nodes: Node[]; edges: Edge[] }) =>
    this.#session.remove({ nodes: nodes.map(({ id }) => id), edges });

  onedgecontextmenu = ({ edge, event }: { edge: Edge; event: MouseEvent }) => {
    event.preventDefault();
    void this.#flow.deleteElements({ edges: [edge] });
  };
}
