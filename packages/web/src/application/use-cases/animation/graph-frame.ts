import { animatedValues, isDriver, type ToastGraph } from "@xtc-toaster/contract";

// What the server renders: the graph without the animation itself.

// what one frame's render needs: no animation node, no delays, no value / factor nodes, no param links. Fps, keys elsewhere,
// track order, a delay's shift or a value's number once applied don't touch the picture, so they don't change this
// graph and don't start a render
export const withoutAnimation = ({
  export: _,
  ...graph
}: ToastGraph): ToastGraph => ({
  ...graph,
  nodes: graph.nodes.filter(
    (node) =>
      node.type !== "animation" && node.type !== "delay" && !isDriver(node),
  ),
  edges: graph.edges.filter(({ sourceHandle }) => sourceHandle === undefined),
});

// a gif worth exporting: some linked track with keys drives a param — else every frame is the same picture.
// A track's value holds before its first key and after its last, so frame 0 tells
export const hasAnimatedParams = (graph: ToastGraph): boolean =>
  animatedValues(graph, 0).size > 0;
