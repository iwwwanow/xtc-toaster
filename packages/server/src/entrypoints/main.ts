// The process's only entry (arch-bnd-08): config, composeApp, lifecycle. No implementations are chosen here.
import { mkdir } from "node:fs/promises";
import { composeApp } from "../composition";
import { loadConfig } from "../config";

const config = loadConfig(process.env);

await mkdir(config.uploadsDir, { recursive: true });

const app = composeApp(config);
const { url } = await app.presentation.start();
app.infra.cleanup.start();

app.infra.logger.info(`server listening on ${url}`);
