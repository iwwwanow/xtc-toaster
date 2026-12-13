import type { Server } from "bun";
import type { Config } from "../config";
import { createBunServer, createHealthMonitor } from "server/infrastructure";
import type { HealthMonitor, WsData } from "server/infrastructure";
import type { ApplicationModule } from "./application.module";
import type { InfrastructureModule } from "./infrastructure.module";

export type StartedServer = { server: Server<WsData>; url: URL };

// The presentation module: the incoming HTTP / ws adapter. The entrypoint only starts it (arch-bnd-05).
export interface PresentationModule {
  /** the liveness probe's heartbeat; started and stopped with the server */
  health: HealthMonitor;
  start(): Promise<StartedServer>;
  stop(): void;
}

export function buildPresentation(
  infra: InfrastructureModule,
  application: ApplicationModule,
  config: Config,
): PresentationModule {
  let server: Server<WsData> | null = null;

  const health = createHealthMonitor({
    maxLagMs: config.healthMaxLagMs,
    intervalMs: config.healthIntervalMs,
    clock: infra.clock,
  });

  return {
    health,
    start: async () => {
      health.start();
      server = await createBunServer({
        port: config.port,
        hostname: config.hostname,
        staticDir: config.staticDir,
        health,
        serverConfig: { renderMaxLayers: config.renderMaxLayers },
        saveUpload: application.saveUpload,
        render: infra.renderFrame,
        exportAnimation: application.exportAnimation,
        findAnimation: application.findAnimation,
      });
      return { server, url: server.url };
    },
    stop: () => {
      health.stop();
      server?.stop(true);
      server = null;
    },
  };
}
