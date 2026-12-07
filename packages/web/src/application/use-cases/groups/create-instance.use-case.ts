import type { FlowNodeOf, FlowPosition } from "../../entities";
import type { IdPort } from "../../ports";

// a group's instance, dropped from the left menu or made by `group` — no own param values: the inside's ones stand
export class CreateInstanceUseCase {
  constructor(private readonly id: IdPort) {}

  execute(
    group: string,
    position: FlowPosition,
    id: string = this.id.generate(),
  ): FlowNodeOf<"group"> {
    return { id, type: "group", position, data: { group } };
  }
}
