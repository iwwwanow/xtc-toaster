import { describe, expect, test } from "bun:test";
import type { ClockPort } from "../ports";
import type { AnimationsRepository, LeftoverFrames, StoredUpload, UploadsRepository } from "../repositories";
import { CleanupUploadsUseCase } from "./cleanup-uploads.use-case";

const NOW = 1_000_000_000;
const HOUR = 3_600_000;
// the use case only compares ages against the ttls it gets — the test picks its own
const FRAMES_TTL = 15 * 60_000;
const clock: ClockPort = { now: () => NOW };

const uploads = (files: StoredUpload[]) => {
  const removed: string[] = [];
  const repository: UploadsRepository = {
    save: async () => {},
    load: async () => null,
    list: async () => files,
    remove: async (ids) => void removed.push(...ids),
  };
  return { repository, removed };
};

const animations = (leftovers: LeftoverFrames[]) => {
  const removed: string[] = [];
  const repository: AnimationsRepository = {
    createJob: async () => {
      throw new Error("must not create");
    },
    framePath: (dir, index) => `${dir}/${index}.png`,
    removeFrames: async (dir) => void removed.push(dir),
    removeFile: async () => {},
    find: async () => null,
    listLeftovers: async () => leftovers,
  };
  return { repository, removed };
};

const cleanup = (
  files: StoredUpload[],
  leftovers: LeftoverFrames[],
  options: { uploadsTtlMs?: number; framesTtlMs?: number } = {},
) => {
  const uploadsFake = uploads(files);
  const animationsFake = animations(leftovers);
  const useCase = new CleanupUploadsUseCase({
    uploads: uploadsFake.repository,
    animations: animationsFake.repository,
    clock,
    uploadsTtlMs: options.uploadsTtlMs ?? 24 * HOUR,
    framesTtlMs: options.framesTtlMs ?? FRAMES_TTL,
  });
  return { useCase, uploads: uploadsFake.removed, frames: animationsFake.removed };
};

describe("cleanup-uploads", () => {
  test("an upload older than the ttl goes, a fresh one stays", async () => {
    const fake = cleanup(
      [
        { id: "old", size: 1, storedAt: NOW - 25 * HOUR },
        { id: "fresh", size: 1, storedAt: NOW - HOUR },
      ],
      [],
    );

    expect(await fake.useCase.execute()).toEqual({ uploads: 1, frames: 0 });
    expect(fake.uploads).toEqual(["old"]);
  });

  test("a frame sequence untouched for the frames' ttl goes, a live one stays", async () => {
    const fake = cleanup(
      [],
      [
        { dir: "/animations/dead", storedAt: NOW - FRAMES_TTL - 1 },
        { dir: "/animations/live", storedAt: NOW - 60_000 },
      ],
    );

    expect(await fake.useCase.execute()).toEqual({ uploads: 0, frames: 1 });
    expect(fake.frames).toEqual(["/animations/dead"]);
  });

  test("both ttls count from the clock, an empty disk removes nothing", async () => {
    const fake = cleanup(
      [{ id: "fresh", size: 1, storedAt: NOW - 23 * HOUR }],
      [{ dir: "/animations/live", storedAt: NOW }],
      { framesTtlMs: 5 * 60_000 },
    );

    expect(await fake.useCase.execute()).toEqual({ uploads: 0, frames: 0 });
    expect([...fake.uploads, ...fake.frames]).toEqual([]);
  });
});