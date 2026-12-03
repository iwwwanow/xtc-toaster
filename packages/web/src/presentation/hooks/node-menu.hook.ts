import { INITIAL_DATA, PARAMS } from "@xtc-toaster/contract";
import type { MenuNodeType } from "../../application";

// The left menu: which node types it offers, how they are grouped, what a drag carries and what a hover says. A rule
// of showing and dragging, not of the toast (decided 03.12 — moved out of application/use-cases/graph).

// every type with params; input and output are fixed.
// PARAMS — ranges (sliders), INITIAL_DATA — the rest (a select, a color, a matrix)
export const MENU_NODE_TYPES = [...Object.keys(PARAMS), ...Object.keys(INITIAL_DATA)] as MenuNodeType[];

// drag & drop from the menu onto the canvas carries the node type under this mime
export const NODE_TYPE_MIME = "application/x-xtc-node-type";

// one phrase «what the node does» — a tooltip on the menu item
export const NODE_HINTS = {
  selectColor: "keeps pixels of one color, the rest goes transparent",
  selectVivid: "keeps vivid (or dull) pixels",
  selectBright: "keeps light (or dark) pixels",
  channel: "keeps one of red / green / blue / alpha",
  fill: "paints the whole picture one color",
  tint: "paints what's visible, keeps transparency",
  colorNoise: "shifts every pixel's color at random",
  opacity: "makes the picture see-through",
  blur: "softens the picture",
  move: "shifts the picture",
  rotate: "turns the picture around its center",
  scale: "makes the picture bigger or smaller",
  skew: "leans the picture",
  turn3d: "turns the picture like a card",
  corners: "drags the four corners",
  matrix: "a raw 3×3 transform, for experts",
  layers: "stacks pictures with blend modes",
  animation: "changes numeric params from frame to frame, one per graph",
  delay: "plays the params wired through it some frames later",
  value: "one number for every param wired into it",
  factor: "one share 0–1 of each wired param's own range",
} as const satisfies Record<MenuNodeType, string>;

// the left menu, a rule between groups; every menu type in exactly one (node-menu.hook.test.ts)
export const NODE_CATEGORIES = [
  { name: "select", types: ["selectColor", "selectVivid", "selectBright", "channel"] },
  { name: "color", types: ["fill", "tint", "colorNoise", "opacity"] },
  { name: "effect", types: ["blur"] },
  { name: "move", types: ["move", "rotate", "scale", "skew", "turn3d", "corners", "matrix"] },
  { name: "layers", types: ["layers"] },
  { name: "animation", types: ["animation", "delay"] },
  // the params wired into them take a value's number or a factor's share of their range
  { name: "value", types: ["value", "factor"] },
] as const satisfies readonly { name: string; types: readonly MenuNodeType[] }[];

export const isMenuNodeType = (type: string): type is MenuNodeType => (MENU_NODE_TYPES as string[]).includes(type);
