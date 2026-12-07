import { INITIAL_DATA, PARAMS } from "@xtc-toaster/contract";

// node types of the left menu: everything with params; input and output are fixed.
// PARAMS — ranges (sliders), INITIAL_DATA — the rest (a select, a color, a matrix)
export type MenuNodeType = keyof typeof PARAMS | keyof typeof INITIAL_DATA;

// a left menu item: a node type or a group to drop into
export type MenuItem = MenuNodeType | `group:${string}`;

// what the left menu drags out for a group — the id under `group:`
const GROUP_ITEM = "group:";
export const groupItem = (group: string): MenuItem => `${GROUP_ITEM}${group}`;
export const itemGroup = (item: string): string | null =>
  item.startsWith(GROUP_ITEM) ? item.slice(GROUP_ITEM.length) : null;
