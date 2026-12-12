import { readFile, readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { decodePixels } from "@xtc-toaster/lib/infrastructure";
import type { StoredUpload, UploadPixels, UploadsRepository } from "server/application";

// A public upload fills the disk without this; docker can't cap a bind mount's size, so the app does it. An
// expired / evicted picture → the usual `image not found`.
export type UploadsOptions = { dir: string; maxTotalBytes: number };

type StoredFile = { id: string; path: string; size: number; mtimeMs: number };

// oldest first; a directory (the animations' one) is not an upload
const listFiles = async (dir: string): Promise<StoredFile[]> => {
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

const remove = (files: StoredFile[]) => Promise.all(files.map(({ path }) => rm(path, { force: true })));

// null when the file is gone (expired / evicted) — the caller turns it into its error. No exists() before the read:
// the main thread removes files while the render worker reads them, ENOENT is the only honest answer.
// imageId must be a uuid (contract validates it) — it builds the path: docs/backlog/2026-11-02_image-id-path-safety.md
// The render worker plugs this straight into its `LoadImage` port (render.worker.ts), hence a plain function.
export const loadUpload = async (dir: string, imageId: string): Promise<UploadPixels | null> => {
  const bytes = await readFile(join(dir, imageId)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  return bytes && decodePixels(bytes);
};

export class FsUploadsRepository implements UploadsRepository {
  // one save at a time: two concurrent uploads must not count the same free space
  private saving: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: UploadsOptions) {}

  // before writing `bytes`: the oldest files go until the new one fits
  save(imageId: string, bytes: Uint8Array): Promise<void> {
    const run = this.saving.then(async () => {
      const files = await listFiles(this.options.dir);
      let total = files.reduce((sum, { size }) => sum + size, 0) + bytes.length;
      const evicted: StoredFile[] = [];
      for (const file of files) {
        if (total <= this.options.maxTotalBytes) break;
        evicted.push(file);
        total -= file.size;
      }
      await remove(evicted);
      await Bun.write(join(this.options.dir, imageId), bytes);
    });
    this.saving = run.catch(() => {});
    return run;
  }

  load(imageId: string): Promise<UploadPixels | null> {
    return loadUpload(this.options.dir, imageId);
  }

  async list(): Promise<StoredUpload[]> {
    return (await listFiles(this.options.dir)).map(({ id, size, mtimeMs }) => ({ id, size, storedAt: mtimeMs }));
  }

  async remove(ids: readonly string[]): Promise<void> {
    await Promise.all(ids.map((id) => rm(join(this.options.dir, id), { force: true })));
  }
}