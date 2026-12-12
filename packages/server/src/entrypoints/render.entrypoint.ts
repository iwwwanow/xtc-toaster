// The render worker's entry (arch-bnd-08): its own config, the composition module, the loop. Nothing else.
import { buildRenderWorker } from "server/composition";
import { startRenderWorker } from "server/infrastructure";
import { loadConfig } from "../config";

startRenderWorker(buildRenderWorker(loadConfig(process.env)));
