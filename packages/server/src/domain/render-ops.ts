import type { BlendMode, GraphNode } from "@xtc-toaster/contract";
import type { ImageSize, Pixels } from "./image";

// a node the pixel engine paints; input, layers, animation, delay, output, opacity and the param drivers are the
// domain engine's own
export type PixelNode = Exclude<
  GraphNode,
  | Extract<GraphNode, { type: "input" | "layers" | "animation" | "delay" | "output" | "opacity" }>
  | Extract<GraphNode, { type: "value" | "factor" | "group" | "groupInput" | "groupOutput" }>
>;

// one row of a layers node, bottom → top, as the engine hands it to `compose`
export type RenderRow = { data: Pixels; opacity: number; blendMode: BlendMode };

// The port to the pixel engine (lib): the domain plans and orders, the adapter knows how a node paints.
// `apply` returns the pixels to carry on with — some ops replace the buffer, so consumers use the result,
// never the argument.
export interface RenderOps {
  apply(node: PixelNode, pixels: Pixels, size: ImageSize): Pixels;
  compose(rows: RenderRow[], size: ImageSize): Pixels;
}
