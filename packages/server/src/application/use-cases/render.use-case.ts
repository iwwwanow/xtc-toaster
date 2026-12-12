// The render use case: a ToastGraph → runGraph → a PNG. No HTTP/WS/worker concerns here.
import { encodePng } from "@xtc-toaster/lib";
import type { ToastGraph } from "@xtc-toaster/contract";
import { runGraph } from "../shared/run-graph.util";
import type { LoadImage } from "../shared/run-graph.util";

export class RenderUseCase {
  execute(graph: ToastGraph, loadImage: LoadImage, maxLayers?: number) {
    return runGraph(graph, loadImage, maxLayers).then(({ data, width, height }) => ({
      png: encodePng(data, { width, height }),
      width,
      height,
    }));
  }
}