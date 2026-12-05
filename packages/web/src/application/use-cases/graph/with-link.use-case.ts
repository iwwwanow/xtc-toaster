import type { FlowEdge, Link } from "../../entities";
import { linkId } from "../../shared/link.util";
import { WithoutTakenUseCase } from "./without-taken.use-case";

// a link put in place of what its target had (withoutTaken); `keep` — the link being moved, it goes away
export class WithLinkUseCase {
  private readonly withoutTaken = new WithoutTakenUseCase();

  execute(edges: FlowEdge[], link: Link, keep?: string): FlowEdge[] {
    return [...this.withoutTaken.execute(edges, link, keep).filter(({ id }) => id !== keep), { id: linkId(link), ...link }];
  }
}
