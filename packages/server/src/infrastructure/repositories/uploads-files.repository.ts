import { readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import type { StoredUpload, UploadsCleanup } from "server/application";

// The codec-free half of the uploads: names, sizes, ages, removal. The cleanup worker holds this file and never
// `@xtc-toaster/lib` — canvas must not load in a second worker (bun crashes, NAPI fatal error).

export type StoredFile = { id: string; path: string; size: number; mtimeMs: number };

// oldest first; a directory (the animations' one) is not an upload
export const listFiles = async (dir: string): Promise<StoredFile[]> => {
  const names = await readdir(dir);
  const files = await Promise.all(
    names.map(async (id) => {
      const path = join(dir, id);
      const info = await stat(path).catch(() => null);
      return info?.isFile() ? { id, path, size: info.size, mtimeMs: info.mtimeMs } : null;
    }),
  );
  return files.filter((file) => file !== null).sort((a, b) => a.mtimeMs - b.mtimeMs);
};

export const removeFiles = (files: StoredFile[]) => Promise.all(files.map(({ path }) => rm(path, { force: true })));

export class FsUploadsFiles implements UploadsCleanup {
  constructor(private readonly dir: string) {}

  async list(): Promise<StoredUpload[]> {
    return (await listFiles(this.dir)).map(({ id, size, mtimeMs }) => ({ id, size, storedAt: mtimeMs }));
  }

  async remove(ids: readonly string[]): Promise<void> {
    await Promise.all(ids.map((id) => rm(join(this.dir, id), { force: true })));
  }
}
