import { animatedValues } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";

// a gif worth exporting: some linked track with keys drives a param — else every frame is the same picture.
// A track's value holds before its first key and after its last, so frame 0 tells
export class AnimatedParamsUseCase {
  execute(graph: ToastGraph): boolean {
    return animatedValues(graph, 0).size > 0;
  }
}
