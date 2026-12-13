import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { UploadPixels, UploadsRepository } from "server/application";
import { FsUploadsFiles, listFiles, removeFiles } from "./uploads-files.repository";
import type { StoredFile } from "./uploads-files.repository";

// A public upload fills the disk without this; docker can't cap a bind mount's size, so the app does it. An
// expired / evicted picture → the usual `image not found`.

export type UploadsOptions = { dir: string; maxTotalBytes: number };

// null when the file is gone (expired / evicted) — the caller turns it into its error. No exists() before the read:
// the main thread removes files while the render worker reads them, ENOENT is the only honest answer.
// imageId must be a uuid (contract validates it) — it builds the path: docs/backlog/2026-11-02_image-id-path-safety.md
// The render worker plugs this straight into its `LoadImage` port (render.worker.ts), hence a plain function.
export const loadUpload = async (dir: string, imageId: string): Promise<UploadPixels | null> => {
  const bytes = await readFile(join(dir, imageId)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!bytes) return null;
  // the codec loads on the first picture, not with this module — the cleanup worker imports the barrel this sits in
  const { decodePixels } = await import("@xtc-toaster/lib/infrastructure");
  return decodePixels(bytes);
};

// The full repository: the files' listing and removal come from FsUploadsFiles, the codec from loadUpload. The
// cleanup worker gets only the codec-free half (composition/cleanup.module.ts).
export class FsUploadsRepository implements UploadsRepository {
  // one save at a time: two concurrent uploads must not count the same free space
  private saving: Promise<unknown> = Promise.resolve();
  private readonly files: FsUploadsFiles;

  constructor(private readonly options: UploadsOptions) {
    this.files = new FsUploadsFiles(options.dir);
  }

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
      await removeFiles(evicted);
      await Bun.write(join(this.options.dir, imageId), bytes);
    });
    this.saving = run.catch(() => {});
    return run;
  }

  load(imageId: string): Promise<UploadPixels | null> {
    return loadUpload(this.options.dir, imageId);
  }

  list(): ReturnType<FsUploadsFiles["list"]> {
    return this.files.list();
  }

  remove(ids: readonly string[]): Promise<void> {
    return this.files.remove(ids);
  }
}
