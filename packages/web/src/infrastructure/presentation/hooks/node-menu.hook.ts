import { INITIAL_DATA, PARAMS } from "@xtc-toaster/contract";
import type { MenuNodeType } from "../../../application";
import { t } from "../../localization";

// The left menu: which node types it offers, how they are grouped, what a drag carries and what a hover says. A rule
// of showing and dragging, not of the toast (decided 03.12 — moved out of application/use-cases/graph).

// every type with params; input and output are fixed.
// PARAMS — ranges (sliders), INITIAL_DATA — the rest (a select, a color, a matrix)
export const MENU_NODE_TYPES = [...Object.keys(PARAMS), ...Object.keys(INITIAL_DATA)] as MenuNodeType[];

// a left menu item: a node type or a group to drop into
export type MenuItem = MenuNodeType | `group:${string}`;

// what the left menu drags out for a group — the id under `group:`
const GROUP_ITEM = "group:";
export const groupItem = (group: string): MenuItem => `${GROUP_ITEM}${group}`;
export const itemGroup = (item: string): string | null =>
  item.startsWith(GROUP_ITEM) ? item.slice(GROUP_ITEM.length) : null;

// drag & drop from the menu onto the canvas carries the node type under this mime
export const NODE_TYPE_MIME = "application/x-xtc-node-type";

// one phrase «what the node does» — a tooltip on the menu item
export const NODE_HINTS = {
  selectColor: t("hint.selectColor"),
  selectVivid: t("hint.selectVivid"),
  selectBright: t("hint.selectBright"),
  channel: t("hint.channel"),
  fill: t("hint.fill"),
  tint: t("hint.tint"),
  colorNoise: t("hint.colorNoise"),
  opacity: t("hint.opacity"),
  blur: t("hint.blur"),
  move: t("hint.move"),
  rotate: t("hint.rotate"),
  scale: t("hint.scale"),
  skew: t("hint.skew"),
  turn3d: t("hint.turn3d"),
  corners: t("hint.corners"),
  matrix: t("hint.matrix"),
  layers: t("hint.layers"),
  animation: t("hint.animation"),
  delay: t("hint.delay"),
  value: t("hint.value"),
  factor: t("hint.factor"),
} as const satisfies Record<MenuNodeType, string>;

// the left menu, a rule between groups; every menu type in exactly one (node-menu.hook.test.ts)
export const NODE_CATEGORIES = [
  { name: t("category.select"), types: ["selectColor", "selectVivid", "selectBright", "channel"] },
  { name: t("category.color"), types: ["fill", "tint", "colorNoise", "opacity"] },
  { name: t("category.effect"), types: ["blur"] },
  { name: t("category.move"), types: ["move", "rotate", "scale", "skew", "turn3d", "corners", "matrix"] },
  { name: t("category.layers"), types: ["layers"] },
  { name: t("category.animation"), types: ["animation", "delay"] },
  // the params wired into them take a value's number or a factor's share of their range
  { name: t("category.value"), types: ["value", "factor"] },
] as const satisfies readonly { name: string; types: readonly MenuNodeType[] }[];

export const isMenuNodeType = (type: string): type is MenuNodeType => (MENU_NODE_TYPES as string[]).includes(type);
