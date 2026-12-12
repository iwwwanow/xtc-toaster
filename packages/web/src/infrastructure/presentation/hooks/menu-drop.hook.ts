import { useSvelteFlow } from "@xyflow/svelte";
import type { Edge, Node } from "@xyflow/svelte";
import { itemGroup, isMenuNodeType, NODE_TYPE_MIME } from "./node-menu.hook";
import type { MenuItem } from "./node-menu.hook";
import { drawnLinks, linksUnder } from "../utils";
import type { Session } from "../state";

// a node dragged out of the menu has no box yet — the links under this much around the pointer (screen px)
const MENU_DROP_REACH = 24;

// A node dropped from the left menu: it appears where it was let go; onto a highlighted link — into it.
export const useMenuDrop = (session: Session): MenuDrop => new MenuDrop(session);

class MenuDrop {
  readonly #session: Session;
  readonly #flow = useSvelteFlow<Node, Edge>();

  constructor(session: Session) {
    this.#session = session;
  }

  ondragover = (event: DragEvent) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    const type = this.#session.menuDrag;
    if (!type) return;
    const from = this.#flow.screenToFlowPosition({ x: event.clientX - MENU_DROP_REACH, y: event.clientY - MENU_DROP_REACH });
    const to = this.#flow.screenToFlowPosition({ x: event.clientX + MENU_DROP_REACH, y: event.clientY + MENU_DROP_REACH });
    const box = { ...from, width: to.x - from.x, height: to.y - from.y };
    this.#session.dropLink =
      linksUnder(box, drawnLinks()).find((edgeId) => this.#session.canInsertOnLink(type, edgeId)) ?? null;
  };

  ondrop = (event: DragEvent) => {
    event.preventDefault();
    const item = event.dataTransfer?.getData(NODE_TYPE_MIME);
    const link = this.#session.dropLink;
    this.#session.dropLink = null;
    if (!item || (!isMenuNodeType(item) && itemGroup(item) === null)) return;
    this.#session.addNode(
      item as MenuItem,
      this.#flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
      link,
    );
  };
}
