import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdir, readdir, rm, utimes } from "node:fs/promises";
import { join, resolve } from "node:path";
import { animationsDir } from "./animations-files.repository";
import { FsAnimationsRepository } from "./animations.repository";

const UPLOADS_DIR = resolve(import.meta.dirname, "../../../tests/output/animations-repo");

const repository = new FsAnimationsRepository(UPLOADS_DIR);

beforeAll(() => rm(UPLOADS_DIR, { recursive: true, force: true }));
beforeEach(() => mkdir(animationsDir(UPLOADS_DIR), { recursive: true }));
afterAll(() => rm(UPLOADS_DIR, { recursive: true, force: true }));

describe("animations repository", () => {
  test("a job: a frames directory, removed after; the file found by its name, typed by its format", async () => {
    const gif = await repository.createJob("gif");
    await Bun.write(repository.framePath(gif.framesDir, 0), "png");
    await Bun.write(gif.filePath, "GIF89a");
    await repository.removeFrames(gif.framesDir);
    expect(await readdir(animationsDir(UPLOADS_DIR))).toEqual([gif.name]);

    const found = await repository.find(gif.name);
    expect(found?.contentType).toBe("image/gif");
    expect(Buffer.from(found!.body).toString()).toBe("GIF89a");

    const mp4 = await repository.createJob("mp4");
    await Bun.write(mp4.filePath, "mp4");
    expect(mp4.name).toEndWith(".mp4");
    expect((await repository.find(mp4.name))?.contentType).toBe("video/mp4");
    await repository.removeFrames(mp4.framesDir);
    await repository.removeFile(mp4.filePath);
    expect(await repository.find(mp4.name)).toBeNull();
  });

  test("frames are named as the assembly reads them", () => {
    expect(repository.framePath("/frames/job", 0)).toBe(join("/frames/job", "frame-0000.png"));
    expect(repository.framePath("/frames/job", 41)).toBe(join("/frames/job", "frame-0041.png"));
  });

  test.each([
    "../uploads.gif",
    "x.gif",
    `${crypto.randomUUID()}.png`,
    `${crypto.randomUUID()}.gif`,
    `${crypto.randomUUID()}.mp4`,
  ])("%s → not found", async (name) => {
    expect(await repository.find(name)).toBeNull();
  });

  test("leftovers: every sequence directory with its last write; files are no leftovers", async () => {
    const dir = animationsDir(UPLOADS_DIR);
    await mkdir(join(dir, "old-job"), { recursive: true });
    await mkdir(join(dir, "live-job"), { recursive: true });
    await Bun.write(join(dir, "clip.gif"), "x");
    const hourAgo = new Date(Date.now() - 3_600_000);
    await utimes(join(dir, "old-job"), hourAgo, hourAgo);

    const leftovers = await repository.listLeftovers();
    expect(leftovers.map(({ dir: path }) => path.split("/").at(-1)).sort()).toEqual(["live-job", "old-job"]);
    expect(leftovers.find(({ dir: path }) => path.endsWith("old-job"))!.storedAt).toBeLessThan(Date.now() - 3_500_000);
  });

  test("no animations directory yet → nothing to list", async () => {
    expect(await new FsAnimationsRepository(join(UPLOADS_DIR, "none")).listLeftovers()).toEqual([]);
  });
});