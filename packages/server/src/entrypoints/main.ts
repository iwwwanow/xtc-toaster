// The process's only entry (arch-bnd-08): config, composeApp, lifecycle. No implementations are chosen here.
import { mkdir } from "node:fs/promises";
import { composeApp } from "../composition";
import { loadConfig } from "../config";

const config = loadConfig(process.env);

await mkdir(config.uploadsDir, { recursive: true });

const app = composeApp(config);
const { logger } = app.infra;

// Bun's default handlers print the raw thrown value. Anything that escapes to the process level goes through the
// redacting logger instead (arch-rel-03): a rejection does not kill the process — the pollers keep their own restart,
// and a wedged loop is what /healthz is for — while an uncaught exception leaves it in an unknown state.
process.on("unhandledRejection", (reason) => logger.error("unhandled rejection:", reason));
process.on("uncaughtException", (error) => {
  logger.error("uncaught exception, exiting:", error);
  process.exit(1);
});

const { url } = await app.presentation.start();
app.infra.cleanup.start();

logger.info(`server listening on ${url}`);
