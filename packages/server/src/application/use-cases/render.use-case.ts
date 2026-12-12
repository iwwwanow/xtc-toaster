import { expandGroups, validateGraph } from "@xtc-toaster/contract";
import type { InputNode, ToastGraph } from "@xtc-toaster/contract";
import { GraphError, planGraph, renderPixels } from "server/domain";
import type { ImageSize, Pixels, RenderOps } from "server/domain";
import type { LoadImage } from "../ports";

export type RenderUseCaseDeps = {
  renderer: RenderOps;
  loadImage: LoadImage;
  /** over all layers nodes of one render */
  maxLayers: number;
};

// One render of a graph: the graph is checked, its groups expanded, the walk planned, the input picture loaded and
// the pixels rendered. The result is pixels — the codec is I/O and lives outside (the render worker).
export class RenderUseCase {
  constructor(private readonly deps: RenderUseCaseDeps) {}

  async execute(graph: ToastGraph): Promise<{ data: Pixels } & ImageSize> {
    const issue = validateGraph(graph);
    if (issue) throw new GraphError(issue.key, { params: issue.params, nodeId: issue.nodeId });
    // node groups → their insides, wired in (`<instance>/<inner>` ids); the web sends a frame expanded already
    const plan = planGraph(expandGroups(graph), this.deps.maxLayers);

    const input = plan.byId.get(plan.inputId) as InputNode;
    if (input.data.imageId === null) throw new GraphError("error.no_image", { nodeId: input.id });
    const image = await this.deps.loadImage(input.data.imageId);
    if (!image) throw new GraphError("error.image_not_found", { nodeId: input.id });

    return renderPixels(plan, image, this.deps.renderer);
  }
}
