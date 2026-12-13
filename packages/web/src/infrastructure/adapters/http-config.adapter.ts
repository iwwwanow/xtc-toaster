import { ServerConfigSchema } from "@xtc-toaster/contract";
import type { ServerConfig } from "@xtc-toaster/contract";
import type { ServerConfigPort } from "web/application";

// the config is static and tiny; a server that never answers must not hold the page — the editor opens without a
// limit either way (rel-05: no request waits forever)
export const CONFIG_TIMEOUT_MS = 5_000;

// GET /api/config — the server's static settings. Anything but a valid answer throws: the caller logs it and keeps
// the editor unlimited, the server still refuses the render
export class HttpConfigAdapter implements ServerConfigPort {
  constructor(private readonly timeoutMs = CONFIG_TIMEOUT_MS) {}

  async load(): Promise<ServerConfig> {
    const response = await fetch("/api/config", {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`http ${response.status}`);
    return ServerConfigSchema.parse(await response.json());
  }
}
