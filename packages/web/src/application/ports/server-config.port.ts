import type { ServerConfig } from "@xtc-toaster/contract";

// GET /api/config — the static settings the server owns: the caps one render must keep. Read once at start, before
// the first render; a failed read is not fatal — the editor then has no limit in its ui, and the server refuses an
// over-limit render on its own (error.layer_limit).
export interface ServerConfigPort {
  /** the settings the server runs with; throws when it does not answer or answers with something else */
  load(): Promise<ServerConfig>;
}
