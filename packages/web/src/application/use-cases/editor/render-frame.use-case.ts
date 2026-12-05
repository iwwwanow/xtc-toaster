import type { ToastGraph } from "@xtc-toaster/contract";
import type { RenderSocketRepository } from "../../repositories";

// One frame on the server: the graph the editor built for it, sent for a render. Which graph that is (the playhead's
// frame, the groups expanded, no animation node) is the store's derived — FrameGraphUseCase composed with the
// contract's graphAtFrame. The request id comes back from the transport, and the caller keeps it: an answer under an
// older id is a picture the graph has already outgrown
export class RenderFrameUseCase {
  constructor(private readonly socket: RenderSocketRepository) {}

  execute(graph: ToastGraph): number {
    return this.socket.render(graph);
  }
}
