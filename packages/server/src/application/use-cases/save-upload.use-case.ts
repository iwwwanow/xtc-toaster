import { UPLOAD_MAX_MEGAPIXELS } from "@xtc-toaster/contract";
import type { UploadError } from "@xtc-toaster/contract";
import type { ImageInfoPort } from "../ports";
import type { UploadsRepository } from "../repositories";

export type SaveUploadResult =
  | { ok: true; width: number; height: number }
  | { ok: false; error: UploadError };

export type SaveUploadDeps = {
  uploads: UploadsRepository;
  imageInfo: ImageInfoPort;
};

// The upload: the bytes are checked — a png / jpeg within the megapixel cap — and stored under the id the incoming
// adapter made. The id is an argument, not generated here: `crypto` is the platform's (arch-bnd-03).
export class SaveUploadUseCase {
  constructor(private readonly deps: SaveUploadDeps) {}

  async execute({ imageId, bytes }: { imageId: string; bytes: Uint8Array }): Promise<SaveUploadResult> {
    const info = await this.deps.imageInfo.inspect(bytes);
    if (!info) return { ok: false, error: { key: "upload.unsupported_format" } };
    const { width, height } = info;
    // the cap counts what the pixels cost, whatever the file weighs
    if (width * height > UPLOAD_MAX_MEGAPIXELS * 1_000_000)
      return { ok: false, error: { key: "upload.too_many_megapixels", params: { megapixels: UPLOAD_MAX_MEGAPIXELS } } };
    await this.deps.uploads.save(imageId, bytes);
    return { ok: true, width, height };
  }
}