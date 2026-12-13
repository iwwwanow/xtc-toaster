import { z } from "zod";

// GET /api/config — the static settings the server owns and the web reads once at start. Not liveness (/healthz
// answers "the thread runs") and not a ws message: the editor needs the caps before its first render.
export const ServerConfigSchema = z.object({
  // the cap of one render, over all layers nodes of the graph
  renderMaxLayers: z.int().positive(),
});
export type ServerConfig = z.infer<typeof ServerConfigSchema>;
