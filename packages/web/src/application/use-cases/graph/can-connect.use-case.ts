import { validateGraph } from "@xtc-toaster/contract";
import type { FlowEdge, FlowNode, Link } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
import { ScopeMapper } from "../../mappers/scope.mapper";
import type { Scope } from "../../mappers/scope.mapper";
import { WithoutTakenUseCase } from "./without-taken.use-case";

// The same rules the server applies (contract validateGraph), on the graph as it would be with the link in place of
// the one it replaces; no zod parse — runs on every handle the dragged link passes
export class CanConnectUseCase {
  private readonly withoutTaken = new WithoutTakenUseCase();

  execute(nodes: FlowNode[], edges: FlowEdge[], link: Link, scope: Scope = ScopeMapper.root): boolean {
    return validateGraph(scope(FlowMapper.toLevel(nodes, [...this.withoutTaken.execute(edges, link), { ...link, id: "candidate" }]))) === null;
  }
}
