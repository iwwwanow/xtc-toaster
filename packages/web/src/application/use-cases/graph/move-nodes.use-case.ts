import { levelIn, withLevel } from "../../entities";
import type { FlowPosition } from "../../entities";
import type { EditorRepository } from "../../repositories";

// A drag settled — xyflow's payload holds every node of the gesture, already at its final position. One write of the
// level. Nothing is written while the gesture runs: a write would put the nodes back where they stood
export class MoveNodesUseCase {
  constructor(private readonly repository: EditorRepository) {}

  execute(
    level: string | null,
    moved: readonly { id: string; position: FlowPosition }[],
  ): void {
    if (moved.length === 0) return;
    const at = new Map(moved.map(({ id, position }) => [id, position]));
    const flow = this.repository.flow;
    const { nodes, edges } = levelIn(flow, level);
    this.repository.write(
      withLevel(
        flow,
        level,
        nodes.map((node) => {
          const position = at.get(node.id);
          return position ? { ...node, position } : node;
        }),
        edges,
      ),
    );
  }
}
