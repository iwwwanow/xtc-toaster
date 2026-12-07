import { INITIAL_DATA, PARAMS } from "@xtc-toaster/contract";
import type { FlowNode, FlowPosition, MenuNodeType } from "../../entities";
import type { IdPort } from "../../ports";

const hasInitialData = (type: MenuNodeType): type is keyof typeof INITIAL_DATA => type in INITIAL_DATA;

// a node from the left menu: its params at their initials; INITIAL_DATA cloned — the matrix array must not be shared
export class CreateNodeUseCase {
  constructor(private readonly id: IdPort) {}

  execute(type: MenuNodeType, position: FlowPosition): FlowNode {
    const data = hasInitialData(type)
      ? structuredClone(INITIAL_DATA[type])
      : Object.fromEntries(Object.entries(PARAMS[type]).map(([name, { initial }]) => [name, initial]));
    return { id: this.id.generate(), type, position, data } as FlowNode;
  }
}
