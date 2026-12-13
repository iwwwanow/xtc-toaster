import type { AnimationFormat } from "@xtc-toaster/contract";

// A job's places on disk: the frame sequence and the file it makes. `name` is the file's name in the animations
// directory — and the last part of its url. The paths are the adapter's layout, the caller only passes them on.
export type AnimationJob = { name: string; framesDir: string; filePath: string };

// A clip by its name: the bytes and what they are, so the transport can answer with them as they are.
export type AnimationFile = { body: Uint8Array; contentType: string };

// A frame sequence nobody renders anymore — a job a dead process left behind. `storedAt` — its last write (ms).
export type LeftoverFrames = { dir: string; storedAt: number };

// The clips and their frame sequences on disk: a job writes a png per frame, the assembly makes the file from them.
// The files are kept for good (decided 07.11) — only a sequence outlives its job when the process dies mid-render.
export interface AnimationsRepository {
  /** a new job; its frame sequence directory is created empty */
  createJob(format: AnimationFormat): Promise<AnimationJob>;
  /** where frame `index` of the sequence in `framesDir` goes — named as the assembly port reads it */
  framePath(framesDir: string, index: number): string;
  /** the whole sequence; a missing directory is not an error */
  removeFrames(framesDir: string): Promise<void>;
  /** the file; a missing one is not an error */
  removeFile(filePath: string): Promise<void>;
  /** null — not a name this server makes, or it's gone */
  find(name: string): Promise<AnimationFile | null>;
  /** every frame sequence directory on disk, of any age */
  listLeftovers(): Promise<LeftoverFrames[]>;
}

// The cleanup's half — no lib, no ffmpeg: the cleanup worker may hold the adapter (`animations-files.repository.ts`).
export type AnimationsCleanup = Pick<AnimationsRepository, "listLeftovers" | "removeFrames">;