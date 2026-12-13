import type { Config } from "../config";
import { buildApplication } from "./application.module";
import type { ApplicationModule } from "./application.module";
import { buildInfrastructure } from "./infrastructure.module";
import type { InfrastructureModule } from "./infrastructure.module";
import { buildPresentation } from "./presentation.module";
import type { PresentationModule } from "./presentation.module";

// The root assembly: infra → application → presentation (arch-bnd-05).
export interface App {
  infra: InfrastructureModule;
  application: ApplicationModule;
  presentation: PresentationModule;
}

export function composeApp(config: Config): App {
  const infra = buildInfrastructure(config);
  const application = buildApplication(infra, config);
  const presentation = buildPresentation(infra, application, config);
  return { infra, application, presentation };
}
