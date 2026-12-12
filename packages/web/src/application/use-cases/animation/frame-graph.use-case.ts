import { isDriver } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";

// What the server renders: the graph without the animation itself.

// what one frame's render needs: no animation node, no delays, no value / factor nodes, no param links. Fps, keys elsewhere,
// track order, a delay's shift or a value's number once applied don't touch the picture, so they don't change this
// graph and don't start a render
export class FrameGraphUseCase {
  execute({ export: _, ...graph }: ToastGraph): ToastGraph {
    return {
      ...graph,
      nodes: graph.nodes.filter(
        (node) =>
          node.type !== "animation" &&
          node.type !== "delay" &&
          !isDriver(node),
      ),
      edges: graph.edges.filter(({ sourceHandle }) => sourceHandle === undefined),
    };
  }
}
