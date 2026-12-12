// The application module: what the editor opens with. The toast itself is chosen at the edge (root.module.ts) and
// arrives as a graph; everything below is the editor's model (arch-bnd-05).
import type { ToastGraph } from "@xtc-toaster/contract";
import { FlowMapper, LoadEditorUseCase } from "web/application";
import type { FlowRoot } from "web/application";
import type { InfrastructureModule } from "./infrastructure.module";

export interface ApplicationModule {
  initialFlow: FlowRoot;
}

export function buildApplication(infra: InfrastructureModule, defaultToast: ToastGraph): ApplicationModule {
  // the editor as it was before the reload, else the default toast
  const initial = new LoadEditorUseCase(infra.persist).execute() ?? FlowMapper.toFlow(defaultToast);
  return {
    initialFlow: {
      nodes: initial.nodes,
      edges: initial.edges,
      groups: initial.groups ?? [],
      export: initial.export ?? {},
    },
  };
}
