import type { ClockPort } from "../ports";
import type { AnimationsRepository, UploadsRepository } from "../repositories";

// A frame sequence untouched this long outlives its job only when the process died mid-render: a live job writes a
// frame every few seconds.
export const FRAMES_TTL_MS = 15 * 60_000;

export type CleanupUploadsDeps = {
  uploads: UploadsRepository;
  animations: AnimationsRepository;
  clock: ClockPort;
  // how long an upload lives; expired / evicted pictures give the usual `image not found`
  uploadsTtlMs: number;
  // leftover frame sequences: unset — FRAMES_TTL_MS
  framesTtlMs?: number;
};

export type CleanupUploadsResult = { uploads: number; frames: number };

// What the disk keeps without being asked: an upload older than its ttl goes, and so does a frame sequence a dead
// job left behind. The clip files themselves stay for good (decided 07.11).
export class CleanupUploadsUseCase {
  constructor(private readonly deps: CleanupUploadsDeps) {}

  async execute(): Promise<CleanupUploadsResult> {
    const now = this.deps.clock.now();
    const expired = (storedAt: number, ttlMs: number) => now - storedAt > ttlMs;

    const gone = (await this.deps.uploads.list()).filter((upload) =>
      expired(upload.storedAt, this.deps.uploadsTtlMs),
    );
    await this.deps.uploads.remove(gone.map(({ id }) => id));

    const framesTtlMs = this.deps.framesTtlMs ?? FRAMES_TTL_MS;
    const leftovers = (await this.deps.animations.listLeftovers()).filter((frames) =>
      expired(frames.storedAt, framesTtlMs),
    );
    await Promise.all(leftovers.map(({ dir }) => this.deps.animations.removeFrames(dir)));

    return { uploads: gone.length, frames: leftovers.length };
  }
}