import { mkdir, readFile, readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import type { AnimationFormat } from "@xtc-toaster/contract";
import { sequenceFrameName } from "@xtc-toaster/lib/infrastructure";
import type {
  AnimationFile,
  AnimationJob,
  AnimationsRepository,
  LeftoverFrames,
} from "server/application";

// Rendered animations live next to the uploads (the only disk in prod), in a directory of their own: per job a
// frame sequence directory, removed once the file is made, and the file (gif / mp4). The files are kept for good
// (decided 07.11) — no TTL, the uploads' quota doesn't count them.
export const animationsDir = (uploadsDir: string) => join(uploadsDir, "animations");

const FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(gif|mp4)$/;
const CONTENT_TYPES: Record<AnimationFormat, string> = { gif: "image/gif", mp4: "video/mp4" };

export class FsAnimationsRepository implements AnimationsRepository {
  constructor(private readonly uploadsDir: string) {}

  async createJob(format: AnimationFormat): Promise<AnimationJob> {
    const id = crypto.randomUUID();
    const dir = animationsDir(this.uploadsDir);
    const name = `${id}.${format}`;
    const job = { name, framesDir: join(dir, id), filePath: join(dir, name) };
    await mkdir(job.framesDir, { recursive: true });
    return job;
  }

  // the sequence's own names — lib reads a directory by them (assemble-gif.ts)
  framePath(framesDir: string, index: number): string {
    return join(framesDir, sequenceFrameName(index));
  }

  async removeFrames(framesDir: string): Promise<void> {
    await rm(framesDir, { recursive: true, force: true });
  }

  async removeFile(filePath: string): Promise<void> {
    await rm(filePath, { force: true });
  }

  // null — not a name this server makes (the name builds the path), or it's gone
  async find(name: string): Promise<AnimationFile | null> {
    const format = FILE_NAME.exec(name)?.[1] as AnimationFormat | undefined;
    if (!format) return null;
    const body = await readFile(join(animationsDir(this.uploadsDir), name)).catch(() => null);
    return body && { body, contentType: CONTENT_TYPES[format] };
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