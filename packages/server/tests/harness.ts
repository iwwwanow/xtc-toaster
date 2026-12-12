// The integration tests' assembly of the server — the prod one, `composeApp`, with the settings each test needs:
// an uploads directory, its quota, a static build, the render caps. No cleanup cycle: no test waits for a sweep.
import { mkdir } from "node:fs/promises";
import { composeApp } from "server/composition";
import { loadConfig } from "server/config";

export type HarnessOptions = {
  dir: string;
  maxTotalBytes: number;
  staticDir?: string;
  maxLayers?: number;
  maxFrames?: number;
};

// the caps the tests get when they don't set their own — the server's, as an empty env gives them
const { renderMaxLayers, renderMaxFrames } = loadConfig({});

export const startServer = async ({
  dir,
  maxTotalBytes,
  staticDir,
  maxLayers = renderMaxLayers,
  maxFrames = renderMaxFrames,
}: HarnessOptions) => {
  await mkdir(dir, { recursive: true });

  const app = composeApp({
    ...loadConfig({}),
    port: 0,
    staticDir,
    uploadsDir: dir,
    uploadsMaxTotalBytes: maxTotalBytes,
    renderMaxLayers: maxLayers,
    renderMaxFrames: maxFrames,
  });
  const { url } = await app.presentation.start();

  return { url, close: () => app.presentation.stop() };
};
