import { beforeEach, describe, expect, test } from "bun:test";
import { mkdir, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { Logger } from "server/application";
import { FsUploadsRepository, loadUpload } from "./uploads.repository";

// its own dir: beforeEach wipes it, tests/server.test.ts keeps its pictures in output/uploads
const DIR = resolve(import.meta.dirname, "../../../tests/output/uploads-repository");
const FIXTURE_PATH = resolve(import.meta.dirname, "../../../../lib/tests/fixtures/poppies.jpg");
const HOUR = 3_600_000;
const NOW = Date.now();

// an image id is a uuid: it becomes a file name, and the repository refuses anything else
const IDS = {
  a: "11111111-1111-4111-8111-111111111111",
  b: "22222222-2222-4222-8222-222222222222",
  fresh: "33333333-3333-4333-8333-333333333333",
  old: "44444444-4444-4444-8444-444444444444",
  incoming: "55555555-5555-4555-8555-555555555555",
  middle: "66666666-6666-4666-8666-666666666666",
  newest: "77777777-7777-4777-8777-777777777777",
  oldest: "88888888-8888-4888-8888-888888888888",
  one: "99999999-9999-4999-8999-999999999999",
  two: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  picture: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  broken: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  gone: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
} as const;

type Name = keyof typeof IDS;
const id = (name: Name) => IDS[name];
const sorted = (...names: Name[]) => names.map(id).sort();

const noLog = (): Logger => ({
  info: () => {},
  warn: () => {},
  debug: () => {},
  error: () => {},
  child: () => noLog(),
});

const repository = (maxTotalBytes = 1_000_000, log?: Logger) =>
  new FsUploadsRepository({ dir: DIR, maxTotalBytes, ...(log && { log }) });

// `name`, `size` bytes, modified `ageHours` ago
const put = async (name: Name, size: number, ageHours: number) => {
  const path = join(DIR, id(name));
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
    expect(listed.map(({ id: listedId, size }) => [listedId, size])).toEqual([
      [id("old"), 20],
      [id("fresh"), 10],
    ]);
    expect(listed[1]!.storedAt - listed[0]!.storedAt).toBe(4 * HOUR);
  });
});

describe("save", () => {
  test("under the quota — nothing goes", async () => {
    await put("a", 30, 2);
    await put("b", 30, 1);
    await repository(100).save(id("incoming"), new Uint8Array(40));
    expect(await names()).toEqual(sorted("a", "b", "incoming"));
  });

  test("over the quota — the oldest go first, until the new file fits", async () => {
    await put("oldest", 30, 3);
    await put("middle", 30, 2);
    await put("newest", 30, 1);
    await repository(100).save(id("incoming"), new Uint8Array(50));
    expect(await names()).toEqual(sorted("incoming", "newest"));
  });

  test("the eviction is logged", async () => {
    const warned: string[] = [];
    const logger: Logger = { ...noLog(), warn: (line: string) => void warned.push(line) };
    await put("oldest", 30, 2);
    await put("newest", 30, 1);
    await repository(100, logger).save(id("incoming"), new Uint8Array(50));
    expect(warned).toEqual(["uploads: 1 evicted, the quota is full"]);
  });

  test("nothing evicted — nothing logged", async () => {
    const warned: string[] = [];
    const logger: Logger = { ...noLog(), warn: (line: string) => void warned.push(line) };
    await repository(100, logger).save(id("incoming"), new Uint8Array(10));
    expect(warned).toEqual([]);
  });

  test("a file bigger than the quota clears everything", async () => {
    await put("a", 30, 1);
    await repository(100).save(id("incoming"), new Uint8Array(200));
    expect(await names()).toEqual([id("incoming")]);
  });

  test("concurrent saves count the free space one at a time", async () => {
    const files = repository(100);
    await Promise.all([files.save(id("one"), new Uint8Array(60)), files.save(id("two"), new Uint8Array(60))]);
    expect(await names()).toEqual([id("two")]);
  });
});

describe("image id", () => {
  test.each([
    ["a traversal", "../etc/passwd"],
    ["an absolute path", "/etc/passwd"],
    ["an empty string", ""],
    ["a plain name", "picture"],
  ])("save refuses %s — no file outside the directory", async (_, bad) => {
    await expect(repository().save(bad, new Uint8Array(1))).rejects.toThrow(/not an image id/);
    expect(await names()).toEqual([]);
  });

  test.each([
    ["a traversal", "../etc/passwd"],
    ["an absolute path", "/etc/passwd"],
    ["an empty string", ""],
    ["a plain name", "picture"],
  ])("load gives null for %s", async (_, bad) => {
    expect(await repository().load(bad)).toBeNull();
    expect(await loadUpload(DIR, bad)).toBeNull();
  });
});

describe("load", () => {
  test("decodes the stored picture", async () => {
    await repository().save(id("picture"), new Uint8Array(await Bun.file(FIXTURE_PATH).arrayBuffer()));
    const { data, width, height } = (await repository().load(id("picture")))!;
    expect([width, height]).toEqual([250, 359]);
    expect(data.length).toBe(250 * 359 * 4);
  });

  test("a file that is gone — null, not an error", async () => {
    expect(await repository().load(id("gone"))).toBeNull();
    expect(await loadUpload(DIR, id("gone"))).toBeNull();
  });

  test("a broken file is still an error", async () => {
    await put("broken", 10, 1);
    await expect(repository().load(id("broken"))).rejects.toThrow();
  });
});

describe("remove", () => {
  test("the listed files go, the rest stays; a missing one is not an error", async () => {
    await put("a", 10, 1);
    await put("b", 10, 1);
    await repository().remove([id("a"), id("gone")]);
    expect(await names()).toEqual([id("b")]);
  });
});
