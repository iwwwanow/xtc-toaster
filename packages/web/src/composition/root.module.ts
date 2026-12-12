// The root assembly: infra → application → presentation. The default toast is an edge choice, so it is made here,
// not in a layer (arch-bnd-05).
import type { ToastGraph } from "@xtc-toaster/contract";
import { toast2signac } from "@xtc-toaster/toasts";
import type { AppConfig } from "../config";
import { buildApplication } from "./application.module";
import type { ApplicationModule } from "./application.module";
import { buildInfrastructure } from "./infrastructure.module";
import type { InfrastructureModule } from "./infrastructure.module";
import { buildPresentation } from "./presentation.module";
import type { PresentationModule } from "./presentation.module";

export type App = {
  infra: InfrastructureModule;
  app: ApplicationModule;
  presentation: PresentationModule;
};

export function composeApp(config: AppConfig, defaultToast: ToastGraph = toast2signac): App {
  const infra = buildInfrastructure();
  const app = buildApplication(infra, defaultToast);
  const presentation = buildPresentation(app, infra, config);
  return { infra, app, presentation };
}
