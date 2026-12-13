import type { Server } from "bun";
import type { Config } from "../config";
import { createBunServer } from "server/infrastructure";
import type { WsData } from "server/infrastructure";
import type { ApplicationModule } from "./application.module";
import type { InfrastructureModule } from "./infrastructure.module";

export type StartedServer = { server: Server<WsData>; url: URL };

// The presentation module: the incoming HTTP / ws adapter. The entrypoint only starts it (arch-bnd-05).
export interface PresentationModule {
  start(): Promise<StartedServer>;
  stop(): void;
}

export function buildPresentation(
  infra: InfrastructureModule,
  application: ApplicationModule,
  config: Config,
): PresentationModule {
  let server: Server<WsData> | null = null;

  return {
    start: async () => {
      server = await createBunServer({
        port: config.port,
        hostname: config.hostname,
        staticDir: config.staticDir,
        saveUpload: application.saveUpload,
        render: infra.renderFrame,
        exportAnimation: application.exportAnimation,
        findAnimation: application.findAnimation,
      });
      return { server, url: server.url };
    },
    stop: () => {
      server?.stop(true);
      server = null;
    },
  };
}
