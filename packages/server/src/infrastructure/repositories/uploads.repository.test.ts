import { beforeEach, describe, expect, test } from "bun:test";
import { mkdir, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { FsUploadsRepository, loadUpload } from "./uploads.repository";

// its own dir: beforeEach wipes it, tests/server.test.ts keeps its pictures in output/uploads
const DIR = resolve(import.meta.dirname, "../../../tests/output/uploads-repository");
const FIXTURE_PATH = resolve(import.meta.dirname, "../../../../lib/tests/fixtures/poppies.jpg");
const HOUR = 3_600_000;
const NOW = Date.now();

const repository = (maxTotalBytes = 1_000_000) => new FsUploadsRepository({ dir: DIR, maxTotalBytes });

// `name`, `size` bytes, modified `ageHours` ago
const put = async (name: string, size: number, ageHours: number) => {
  const path = join(DIR, name);
  await writeFile(path, new Uint8Array(size));
  const time = new Date(NOW - ageHours * HOUR);
  await utimes(path, time, time);
};

const names = async () => (await readdir(DIR)).sort();

beforeEach(async () => {
  await rm(DIR, { recursive: true, force: true });
  await mkdir(DIR, { recursive: true });
});

describe("list", () => {
  test("the files oldest first, with their size and age; a directory is not an upload", async () => {
    await mkdir(join(DIR, "animations"), { recursive: true });
    await put("fresh", 10, 1);
    await put("old", 20, 5);

    const listed = await repository().list();
    expect(listed.map(({ id, size }) => [id, size])).toEqual([
      ["old", 20],
      ["fresh", 10],
    ]);
    expect(listed[1]!.storedAt - listed[0]!.storedAt).toBe(4 * HOUR);
  });
});

describe("save", () => {
  test("under the quota — nothing goes", async () => {
    await put("a", 30, 2);
    await put("b", 30, 1);
    await repository(100).save("incoming", new Uint8Array(40));
    expect(await names()).toEqual(["a", "b", "incoming"]);
  });

  test("over the quota — the oldest go first, until the new file fits", async () => {
    await put("oldest", 30, 3);
    await put("middle", 30, 2);
    await put("newest", 30, 1);
    await repository(100).save("incoming", new Uint8Array(50));
    expect(await names()).toEqual(["incoming", "newest"]);
  });

  test("a file bigger than the quota clears everything", async () => {
    await put("a", 30, 1);
    await repository(100).save("incoming", new Uint8Array(200));
    expect(await names()).toEqual(["incoming"]);
  });

  test("concurrent saves count the free space one at a time", async () => {
    const files = repository(100);
    await Promise.all([files.save("one", new Uint8Array(60)), files.save("two", new Uint8Array(60))]);
    expect(await names()).toEqual(["two"]);
  });
});

describe("load", () => {
  test("decodes the stored picture", async () => {
    await repository().save("picture", new Uint8Array(await Bun.file(FIXTURE_PATH).arrayBuffer()));
    const { data, width, height } = (await repository().load("picture"))!;
    expect([width, height]).toEqual([250, 359]);
    expect(data.length).toBe(250 * 359 * 4);
  });

  test("a file that is gone — null, not an error", async () => {
    expect(await repository().load("gone")).toBeNull();
    expect(await loadUpload(DIR, "gone")).toBeNull();
  });

  test("a broken file is still an error", async () => {
    await put("broken", 10, 1);
    await expect(repository().load("broken")).rejects.toThrow();
  });
});

describe("remove", () => {
  test("the listed files go, the rest stays; a missing one is not an error", async () => {
    await put("a", 10, 1);
    await put("b", 10, 1);
    await repository().remove(["a", "never-was"]);
    expect(await names()).toEqual(["b"]);
  });
});