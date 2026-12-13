import { describe, expect, test } from "bun:test";
import type { ImageInfo, ImageInfoPort } from "../ports";
import type { UploadsRepository } from "../repositories";
import { SaveUploadUseCase } from "./save-upload.use-case";

const uploads = () => {
  const saved = new Map<string, Uint8Array>();
  const repository: UploadsRepository = {
    save: async (imageId, bytes) => void saved.set(imageId, bytes),
    load: async () => null,
    list: async () => [],
    remove: async () => {},
  };
  return { repository, saved };
};

const imageInfo = (info: ImageInfo | null): ImageInfoPort => ({ inspect: async () => info });

describe("save-upload", () => {
  test("a png / jpeg within the cap — stored under the id the caller made, its size back", async () => {
    const { repository, saved } = uploads();
    const bytes = new Uint8Array([1, 2, 3]);
    const result = await new SaveUploadUseCase({ uploads: repository, imageInfo: imageInfo({ width: 250, height: 359 }) })
      .execute({ imageId: "an-id", bytes });

    expect(result).toEqual({ ok: true, width: 250, height: 359 });
    expect(saved.get("an-id")).toBe(bytes);
  });

  test("not a png / jpeg — the format error, nothing written", async () => {
    const { repository, saved } = uploads();
    const result = await new SaveUploadUseCase({ uploads: repository, imageInfo: imageInfo(null) })
      .execute({ imageId: "an-id", bytes: new Uint8Array([1]) });

    expect(result).toEqual({ ok: false, error: { key: "upload.unsupported_format" } });
    expect(saved.size).toBe(0);
  });

  test("over the megapixel cap — the size error, nothing written", async () => {
    const { repository, saved } = uploads();
    const tooBig = { width: 2000, height: 1001 };
    const result = await new SaveUploadUseCase({ uploads: repository, imageInfo: imageInfo(tooBig) })
      .execute({ imageId: "an-id", bytes: new Uint8Array([1]) });

    expect(result).toEqual({
      ok: false,
      error: { key: "upload.too_many_megapixels", params: { megapixels: 2 } },
    });
    expect(saved.size).toBe(0);
  });

  test("exactly at the cap — stored", async () => {
    const { repository } = uploads();
    const result = await new SaveUploadUseCase({ uploads: repository, imageInfo: imageInfo({ width: 2000, height: 1000 }) })
      .execute({ imageId: "an-id", bytes: new Uint8Array([1]) });

    expect(result).toMatchObject({ ok: true });
  });
});