import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { Flow } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";

// «clear graph»: input → output, the picture stays
export class EmptyFlowUseCase {
  execute(imageId: string | null): Flow {
    return FlowMapper.toFlow({
      version: TOAST_GRAPH_VERSION,
      nodes: [
        { id: "in", type: "input", data: { imageId } },
        { id: "out", type: "output", data: {} },
      ],
      edges: [{ id: "in-out", source: "in", target: "out" }],
    });
  }
}
