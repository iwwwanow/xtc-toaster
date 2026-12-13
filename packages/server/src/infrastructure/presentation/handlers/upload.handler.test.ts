import { describe, expect, test } from "bun:test";
import { UPLOAD_MAX_BYTES } from "@xtc-toaster/contract";
import type { SaveUploadUseCase } from "server/application";
import { createUploadHandler } from "./upload.handler";

const useCase = () => {
  const saved: Uint8Array[] = [];
  const execute = async ({ bytes }: { bytes: Uint8Array }) => {
    saved.push(bytes);
    return { ok: true as const, width: 1, height: 1 };
  };
  return { useCase: { execute } as unknown as SaveUploadUseCase, saved };
};

const post = (name: string, bytes: Uint8Array) => {
  const form = new FormData();
  form.append("file", new Blob([bytes]), name);
  return new Request("http://test/api/images", { method: "POST", body: form });
};

describe("POST /api/images", () => {
  test("a file over the body cap → the cap in megabytes, nothing stored", async () => {
    const { useCase: saveUpload, saved } = useCase();
    const response = await createUploadHandler(saveUpload)(post("big.png", new Uint8Array(UPLOAD_MAX_BYTES + 1)));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ key: "upload.too_large", params: { megabytes: 10 } });
    expect(saved).toHaveLength(0);
  });

  test("a file under the cap goes on to the use case", async () => {
    const { useCase: saveUpload, saved } = useCase();
    const response = await createUploadHandler(saveUpload)(post("small.png", new Uint8Array(3)));
    expect(response.status).toBe(201);
    expect(saved).toHaveLength(1);
  });
});
