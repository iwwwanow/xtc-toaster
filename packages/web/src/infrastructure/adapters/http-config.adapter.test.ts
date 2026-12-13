import { afterEach, describe, expect, test } from "bun:test";
import { HttpConfigAdapter } from "./http-config.adapter";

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

describe("HttpConfigAdapter", () => {
  test("200 — the caps the server runs with", async () => {
    answer(200, { renderMaxLayers: 4 });
    expect(await new HttpConfigAdapter().load()).toEqual({ renderMaxLayers: 4 });
  });

  test("a refusal — the status, nothing invented", async () => {
    answer(500, { key: "error.render_failed" });
    await expect(new HttpConfigAdapter().load()).rejects.toThrow("http 500");
  });

  test("an answer that is no server config — refused, the limit is not guessed", async () => {
    answer(200, { renderMaxLayers: 0 });
    await expect(new HttpConfigAdapter().load()).rejects.toBeDefined();
  });

  test("silence longer than the limit — the request is aborted, no config", async () => {
    let given: AbortSignal | undefined;
    globalThis.fetch = ((_url: string, init: RequestInit) => {
      given = init.signal ?? undefined;
      // a server that never answers: the request only ends when the adapter's deadline aborts it
      return new Promise((_resolve, reject) => {
        given?.addEventListener("abort", () => reject(given?.reason));
      });
    }) as unknown as typeof fetch;

    await expect(new HttpConfigAdapter(10).load()).rejects.toBeDefined();
    expect(given?.aborted).toBe(true);
  });
});
