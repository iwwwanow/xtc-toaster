import { paramBounds } from "@xtc-toaster/contract";
import type { ParamBounds } from "@xtc-toaster/contract";
import type { FlowGroup, FlowNode } from "../../entities";
import { groupOf, isInstance } from "../../entities";
import { ExposedParamsUseCase } from "./exposed-params.use-case";

// a numeric param's bounds on a node of the level — an instance's exposed one by its inner node
export class ParamBoundsOfUseCase {
  private readonly exposedParams = new ExposedParamsUseCase();

  execute(
    groups: readonly FlowGroup[],
    node: FlowNode | undefined,
    param: string,
  ): ParamBounds | null {
    if (!node) return null;
    if (!isInstance(node)) return paramBounds(node.type, param);
    return (
      this.exposedParams
        .execute(groups, groupOf(groups, node))
        .find(({ id }) => id === param)?.bounds ?? null
    );
  }
}
