import { INITIAL_DATA, PARAMS } from "@xtc-toaster/contract";

// node types of the left menu: everything with params; input and output are fixed.
// PARAMS — ranges (sliders), INITIAL_DATA — the rest (a select, a color, a matrix)
export type MenuNodeType = keyof typeof PARAMS | keyof typeof INITIAL_DATA;

// a left menu item: a node type or a group to drop into
export type MenuItem = MenuNodeType | `group:${string}`;
