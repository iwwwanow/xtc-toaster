// The presentation module: the session over the editor's repositories and ports. The entrypoint only mounts it
// (arch-bnd-05).
import type { AppConfig } from "../config";
import { Session } from "web/infrastructure";
import type { ApplicationModule } from "./application.module";
import type { InfrastructureModule } from "./infrastructure.module";

export interface PresentationModule {
  session: Session;
}

export function buildPresentation(
  app: ApplicationModule,
  infra: InfrastructureModule,
  config: AppConfig,
): PresentationModule {
  return {
    session: new Session({
      repository: infra.editor(app.initialFlow),
      history: infra.history(app.initialFlow),
      persist: infra.persist,
      upload: infra.upload,
      socket: infra.socket,
      download: infra.download,
      serverConfig: infra.serverConfig,
      id: infra.id,
      config,
    }),
  };
}
