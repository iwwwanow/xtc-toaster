import type { MenuNodeType } from "web/application";
import type { Session } from "../state";
import { NODE_TYPE_MIME } from "./node-menu.hook";
import type { MenuItem } from "./node-menu.hook";

type Hint = { text: string; x: number; y: number };

// the hint sits beside the hovered item, this far from the menu's right edge
const HINT_GAP = 4;

// The left menu's behaviour: the debug page's link, a type or a group dragged onto the canvas, the hint of a hovered
// item. The items themselves (what to offer, how to group it, what a drag carries) stay in node-menu.hook.ts —
// `useNodeMenuPanel(session)` returns the one instance the markup reads.
export const useNodeMenuPanel = (session: Session): NodeMenuPanel => new NodeMenuPanel(session);

class NodeMenuPanel {
  // the menu scrolls, and a scroll box clips what sticks out of it — so the hint isn't a child of the item (uiu's css
  // tooltip) but one fixed element beside the hovered item; gone on leave / scroll / drag
  hint = $state<Hint | null>(null);

  readonly #session: Session;

  constructor(session: Session) {
    this.#session = session;
  }

  // dev only (vite.config.ts): the page with every test toast by name — hidden in a build, the list doesn't ship
  get menuHref() {
    return this.#session.menuHref;
  }

  // one animation node per graph (contract), at the root — never inside a group
  taken = (type: MenuNodeType) =>
    type === "animation" && (this.#session.animationNode !== undefined || this.#session.openGroup !== undefined);

  ondragstart = (event: DragEvent, item: MenuItem) => {
    this.hint = null;
    this.#session.menuDrag = item;
    event.dataTransfer?.setData(NODE_TYPE_MIME, item);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  };

  // dropped or not — the drag is over, the link under it isn't highlighted any more
  ondragend = () => {
    this.#session.menuDrag = null;
    this.#session.dropLink = null;
  };

  onenter = (text: string, { currentTarget }: MouseEvent & { currentTarget: HTMLElement }) => {
    // right of the whole menu, not of the item — the scrollbar sits between them
    const { right } = (currentTarget.closest(".node-menu") ?? currentTarget).getBoundingClientRect();
    const { top, height } = currentTarget.getBoundingClientRect();
    this.hint = { text, x: right + HINT_GAP, y: top + height / 2 };
  };

  onleave = () => {
    this.hint = null;
  };

  onscroll = () => {
    this.hint = null;
  };
}
