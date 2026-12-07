import {
  UploadErrorSchema,
  UploadResponseSchema,
} from "@xtc-toaster/contract";
import type { ImageUploadPort } from "../../application";

// POST /api/images — multipart, field "file"; throws with the response payload as `cause`. The picture's bytes, its
// format and its size are checked on the server; the id it answers with is all the editor keeps
export class HttpImageUploadAdapter implements ImageUploadPort {
  async upload(file: File): Promise<string> {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/images", { method: "POST", body });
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
