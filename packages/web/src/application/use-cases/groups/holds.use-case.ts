import type { FlowGroup } from "../../entities";
import { isInstance } from "../../entities";

// does `outer` hold an instance of `inner`, at any depth (or is it `inner`) — an instance of `outer` inside `inner`
// would be a group holding itself
export class HoldsUseCase {
  execute(
    groups: readonly FlowGroup[],
    outer: string,
    inner: string,
  ): boolean {
    const seen = new Set<string>();
    const walk = (id: string): boolean => {
      if (id === inner) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      const group = groups.find((group) => group.id === id);
      return (
        group?.nodes.some((node) => isInstance(node) && walk(node.data.group)) ??
        false
      );
    };
    return walk(outer);
  }
}
