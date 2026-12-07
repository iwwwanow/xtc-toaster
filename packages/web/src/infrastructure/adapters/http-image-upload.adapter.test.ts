import { afterEach, describe, expect, test } from "bun:test";
import { HttpImageUploadAdapter } from "./http-image-upload.adapter";

const original = globalThis.fetch;

const answer = (status: number, body: unknown) => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(body), {
      status,
    })) as unknown as typeof fetch;
};

// afterEach restores the browser's (bun's) fetch — the next test answers on its own
afterEach(() => {
  globalThis.fetch = original;
});

const file = () => new File(["png"], "poppies.png", { type: "image/png" });

describe("HttpImageUploadAdapter", () => {
  test("201 — the id the server kept the picture under", async () => {
    answer(201, {
      imageId: "3f2a1c4e-0000-4000-8000-000000000001",
      width: 2,
      height: 3,
    });
    expect(await new HttpImageUploadAdapter().upload(file())).toBe(
      "3f2a1c4e-0000-4000-8000-000000000001",
    );
  });

  test("400 — the server's key, the ui renders its text", async () => {
    answer(400, { key: "upload.too_large", params: { megapixels: 4 } });
    await expect(
      new HttpImageUploadAdapter().upload(file()),
    ).rejects.toThrow("upload.too_large");
  });

  test("an answer that is no upload response — the status, nothing invented", async () => {
    answer(502, { unexpected: true });
    await expect(
      new HttpImageUploadAdapter().upload(file()),
    ).rejects.toThrow("http 502");
  });

  test("silence longer than the limit — the request is aborted, the upload fails", async () => {
    let given: AbortSignal | undefined;
    globalThis.fetch = ((_url: string, init: RequestInit) => {
      given = init.signal ?? undefined;
      // a server that never answers: the request only ends when the adapter's deadline aborts it
      return new Promise((_resolve, reject) => {
        given?.addEventListener("abort", () => reject(given?.reason));
      });
    }) as unknown as typeof fetch;

    await expect(
      new HttpImageUploadAdapter(10).upload(file()),
    ).rejects.toBeDefined();
    expect(given?.aborted).toBe(true);
  });
});
