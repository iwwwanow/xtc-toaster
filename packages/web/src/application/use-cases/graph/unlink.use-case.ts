import { levelIn, withLevel } from "../../entities";
import type { EditorRepository } from "../../repositories";

// A link end let go into empty space — the link goes; one write of the level
export class UnlinkUseCase {
  constructor(private readonly repository: EditorRepository) {}

  execute(level: string | null, edgeId: string): void {
    const flow = this.repository.flow;
    const { nodes, edges } = levelIn(flow, level);
    this.repository.write(
      withLevel(
        flow,
        level,
        nodes,
        edges.filter(({ id }) => id !== edgeId),
      ),
    );
  }
}
