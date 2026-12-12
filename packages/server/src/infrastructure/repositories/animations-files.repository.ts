import { readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import type { AnimationsCleanup, LeftoverFrames } from "server/application";

// The codec-free half of the animations repository: frame sequences and their removal. The cleanup worker holds
// this file — ffmpeg (`@xtc-toaster/lib/infrastructure`) must not load there.

// Rendered animations live next to the uploads (the only disk in prod), in a directory of their own: per job a
// frame sequence directory, removed once the file is made, and the file (gif / mp4). The files are kept for good
// (decided 07.11) — no TTL, the uploads' quota doesn't count them.
export const animationsDir = (uploadsDir: string) => join(uploadsDir, "animations");

export class FsAnimationsFiles implements AnimationsCleanup {
  constructor(private readonly uploadsDir: string) {}

  async removeFrames(framesDir: string): Promise<void> {
    await rm(framesDir, { recursive: true, force: true });
  }

  // every sequence directory, whatever its age — how old is too old is the caller's rule
  async listLeftovers(): Promise<LeftoverFrames[]> {
    const dir = animationsDir(this.uploadsDir);
    const names = await readdir(dir).catch(() => []);
    const found = await Promise.all(
      names.map(async (name) => {
        const path = join(dir, name);
        const info = await stat(path).catch(() => null);
        return info?.isDirectory() ? { dir: path, storedAt: info.mtimeMs } : null;
      }),
    );
    return found.filter((frames) => frames !== null);
  }
}
