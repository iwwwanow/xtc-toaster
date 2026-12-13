// A stored upload: the picture file, its size and when it appeared — the cleanup goes by age.
export type StoredUpload = { id: string; size: number; storedAt: number };

// A picture as a render reads it. Same shape as `LoadImage` gives (ports/load-image.port.ts), so a repository
// loaded picture plugs into the render unchanged.
export type UploadPixels = { data: Uint8ClampedArray; width: number; height: number };

// The pictures on disk: what the upload writes and the render reads. The disk's own limits — where it is, how much
// it may hold — belong to the adapter.
export interface UploadsRepository {
  /** the picture under `imageId`; the oldest uploads go first, until the total fits */
  save(imageId: string, bytes: Uint8Array): Promise<void>;
  /** the picture's pixels; null — no such file (expired / evicted) */
  load(imageId: string): Promise<UploadPixels | null>;
  /** every stored upload, oldest first */
  list(): Promise<StoredUpload[]>;
  /** removes the files; a missing one is not an error */
  remove(ids: readonly string[]): Promise<void>;
}

// The cleanup's half — everything it needs, and no codec: the cleanup worker may hold the adapter without loading
// canvas (`infrastructure/repositories/uploads-files.repository.ts`).
export type UploadsCleanup = Pick<UploadsRepository, "list" | "remove">;