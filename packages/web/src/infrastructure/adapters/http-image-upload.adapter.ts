import {
  UploadErrorSchema,
  UploadResponseSchema,
} from "@xtc-toaster/contract";
import type { ImageUploadPort } from "../../application";

// the server not answering is a failed upload like any other — the store shows `store.uploadFailed` (rel-05: no
// request may leave the ui waiting forever)
export const UPLOAD_TIMEOUT_MS = 30_000;

// POST /api/images — multipart, field "file"; throws with the response payload as `cause`. The picture's bytes, its
// format and its size are checked on the server; the id it answers with is all the editor keeps
export class HttpImageUploadAdapter implements ImageUploadPort {
  constructor(private readonly timeoutMs = UPLOAD_TIMEOUT_MS) {}

  async upload(file: File): Promise<string> {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/images", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const payload: unknown = await response.json().catch(() => null);

    if (response.status === 201)
      return UploadResponseSchema.parse(payload).imageId;
    // the refusal as { key, params? } (error.ts) — the store renders it through t()
    const error = UploadErrorSchema.safeParse(payload);
    throw new Error(error.success ? error.data.key : `http ${response.status}`, {
      cause: payload,
    });
  }
}
