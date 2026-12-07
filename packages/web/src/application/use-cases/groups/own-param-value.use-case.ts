import type { FlowGroup, FlowNode } from "../../entities";
import { groupOf, isInstance } from "../../entities";
import { ExposedParamsUseCase } from "./exposed-params.use-case";

// the value a param has in the node's own data — an instance's: its own one, else the inner node's
export class OwnParamValueUseCase {
  private readonly exposedParams = new ExposedParamsUseCase();

  execute(
    groups: readonly FlowGroup[],
    node: FlowNode | undefined,
    param: string,
  ): number | null {
    if (isInstance(node)) {
      const exposed = this.exposedParams
        .execute(groups, groupOf(groups, node))
        .find(({ id }) => id === param);
      return exposed ? node.data.params?.[param] ?? exposed.value : null;
    }
    const value = (node?.data as Record<string, unknown> | undefined)?.[param];
    return typeof value === "number" ? value : null;
  }
}
