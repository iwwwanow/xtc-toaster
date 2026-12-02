import type { FlowNodeOf, FlowPosition } from "../../entities";

// a group's instance, dropped from the left menu or made by `group` — no own param values: the inside's ones stand
export class CreateInstanceUseCase {
  execute(
    group: string,
    position: FlowPosition,
    id: string = crypto.randomUUID(),
  ): FlowNodeOf<"group"> {
    return { id, type: "group", position, data: { group } };
  }
}
