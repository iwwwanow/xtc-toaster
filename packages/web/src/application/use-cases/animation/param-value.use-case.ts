import { OwnParamValueUseCase } from "../groups/own-param-value.use-case";
import type { FlowGroup, FlowNode } from "../../entities";

const ownParamValue = new OwnParamValueUseCase();

// the value a param has in the node's own data; an instance's exposed one — its own, else the inner node's
export class ParamValueUseCase {
  execute(
    nodes: readonly FlowNode[],
    nodeId: string,
    param: string,
    groups: readonly FlowGroup[] = [],
  ): number | null {
    return ownParamValue.execute(
      groups,
      nodes.find(({ id }) => id === nodeId),
      param,
    );
  }
}
