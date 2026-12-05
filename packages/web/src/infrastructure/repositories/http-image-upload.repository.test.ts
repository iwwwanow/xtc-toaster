import { afterEach, describe, expect, test } from "bun:test";
import { HttpImageUploadRepository } from "./http-image-upload.repository";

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

describe("HttpImageUploadRepository", () => {
  test("201 — the id the server kept the picture under", async () => {
    answer(201, {
      imageId: "3f2a1c4e-0000-4000-8000-000000000001",
      width: 2,
      height: 3,
    });
    expect(await new HttpImageUploadRepository().upload(file())).toBe(
      "3f2a1c4e-0000-4000-8000-000000000001",
    );
  });

  test("400 — the server's reason, as the message the ui makes a caption of", async () => {
    answer(400, { error: "too-large" });
    await expect(
      new HttpImageUploadRepository().upload(file()),
    ).rejects.toThrow("too-large");
  });

  test("an answer that is no upload response — the status, nothing invented", async () => {
    answer(502, { unexpected: true });
    await expect(
      new HttpImageUploadRepository().upload(file()),
    ).rejects.toThrow("http 502");
  });
});
