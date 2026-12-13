// The cleanup worker's process entry (arch-bnd-08): its own config, the composition module, the loop. Nothing reachable
// from here loads canvas / ffmpeg — see composition/cleanup.module.ts.
import { ConsoleLoggerAdapter, startCleanupWorker } from "server/infrastructure";
import { buildCleanup } from "../composition";
import { loadConfig } from "../config";

const config = loadConfig(process.env);

startCleanupWorker({ cleanup: buildCleanup(config), intervalMs: config.cleanupIntervalMs, log: new ConsoleLoggerAdapter("cleanup") });
