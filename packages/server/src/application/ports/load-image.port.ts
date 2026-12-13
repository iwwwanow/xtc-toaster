import type { ImageSize, Pixels } from "server/domain";

// The port to where a picture lives: its pixels and size, or null — no such picture. The render worker plugs the
// uploads repository into it; the use case only knows the port.
export type LoadImage = (imageId: string) => Promise<({ data: Pixels } & ImageSize) | null>;
