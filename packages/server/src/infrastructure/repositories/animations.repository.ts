import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { AnimationFormat } from "@xtc-toaster/contract";
import type { AnimationFile, AnimationJob, AnimationsRepository } from "server/application";
import { animationsDir, FsAnimationsFiles } from "./animations-files.repository";

const FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(gif|mp4)$/;
const CONTENT_TYPES: Record<AnimationFormat, string> = { gif: "image/gif", mp4: "video/mp4" };

// frame-0000.png, … — the name lib's assembleGifFromFrames reads by; kept here because this module must not load
// lib's codec (`@xtc-toaster/lib/infrastructure`), the export round-trip test holds the two in step
const frameName = (index: number) => `frame-${String(index).padStart(4, "0")}.png`;

// The full repository: frame sequences come from FsAnimationsFiles; the job's paths, the frame names and the
// assembly's file I/O are lib's. The cleanup worker gets only the codec-free half (composition/cleanup.module.ts).
export class FsAnimationsRepository implements AnimationsRepository {
  private readonly files: FsAnimationsFiles;

  constructor(private readonly uploadsDir: string) {
    this.files = new FsAnimationsFiles(uploadsDir);
  }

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
    return join(framesDir, frameName(index));
  }

  removeFrames(framesDir: string): Promise<void> {
    return this.files.removeFrames(framesDir);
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

  listLeftovers(): ReturnType<FsAnimationsFiles["listLeftovers"]> {
    return this.files.listLeftovers();
  }
}
