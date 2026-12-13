import { describe, expect, test } from "bun:test";
import type { Logger } from "server/application";
import { GraphError } from "server/domain";
import { createRenderQueue } from "./render-queue.worker";
import type { RenderRequest } from "./render-queue.worker";

const scripted = new URL("../../../tests/fixtures/scripted-worker.ts", import.meta.url);
const broken = new URL("../../../tests/fixtures/broken-worker.ts", import.meta.url);

const log = (): Logger & { lines: string[]; errors: string[] } => {
  const lines: string[] = [];
  const errors: string[] = [];
  const logger: Logger & { lines: string[]; errors: string[] } = {
    info: (...args) => void lines.push(args.join(" ")),
    warn: () => {},
    debug: () => {},
    error: (...args) => void errors.push(args.join(" ")),
    child: () => logger,
    lines,
    errors,
  };
  return logger;
};

// the tests that don't care about the deadline get one long enough never to fire
const queue = (url: URL, timeoutMs = 5_000) => createRenderQueue(url, { timeoutMs, log: log() });

const request = (action: "reply" | "exit" | "throw" | "silence") => ({ action }) as unknown as RenderRequest;

describe("render queue: a dead worker", () => {
  test("a worker alive — the reply comes back", async () => {
    const render = queue(scripted);
    expect(await render(request("reply"))).toMatchObject({ width: 1, height: 1 });
  });

  test("the worker exits mid-render — that render fails, the next one gets a fresh worker", async () => {
    const render = queue(scripted);
    await expect(render(request("exit"))).rejects.toThrow("render worker exited");
    expect(await render(request("reply"))).toMatchObject({ width: 1 });
  });

  test("an uncaught error in the worker — that render fails, the next one gets a fresh worker", async () => {
    const render = queue(scripted);
    await expect(render(request("throw"))).rejects.toThrow("worker blew up");
    expect(await render(request("reply"))).toMatchObject({ width: 1 });
  });

  test("renders waiting in line get their turn after the death", async () => {
    const render = queue(scripted);
    const [dead, next] = [render(request("exit")), render(request("reply"))];
    await expect(dead).rejects.toThrow();
    expect(await next).toMatchObject({ width: 1 });
  });

  test("a worker that can't even load — every render fails, none hangs", async () => {
    const render = queue(broken);
    await expect(render(request("reply"))).rejects.toThrow("worker failed to load");
    await expect(render(request("reply"))).rejects.toThrow("worker failed to load");
  });

  test("a worker death is logged", async () => {
    const logger = log();
    const render = createRenderQueue(scripted, { timeoutMs: 5_000, log: logger });
    await expect(render(request("exit"))).rejects.toThrow();
    expect(logger.errors.some((line) => line.includes("render worker gone"))).toBe(true);
  });
});

describe("render queue: the deadline", () => {
  test("a silent worker → render_timeout, and the next render gets a fresh worker", async () => {
    const render = queue(scripted, 20);
    const failure = await render(request("silence")).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(GraphError);
    expect((failure as GraphError).key).toBe("error.render_timeout");

    expect(await render(request("reply"))).toMatchObject({ width: 1 });
  });

  test("the timeout is logged, the next worker start is logged too", async () => {
    const logger = log();
    const render = createRenderQueue(scripted, { timeoutMs: 20, log: logger });
    await expect(render(request("silence"))).rejects.toThrow();
    expect(logger.errors.some((line) => line.includes("render timed out after 20ms"))).toBe(true);

    await render(request("reply"));
    expect(logger.lines.filter((line) => line === "render worker started")).toHaveLength(2);
  });

  test("a reply well within the deadline never times out", async () => {
    const render = queue(scripted, 50);
    expect(await render(request("reply"))).toMatchObject({ width: 1 });
    // and the queue is free again: the deadline of the finished render must not fire into the next one
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(await render(request("reply"))).toMatchObject({ width: 1 });
  });

  test("renders waiting in line are not counted against the deadline", async () => {
    const render = queue(scripted, 40);
    const slow = render(request("silence"));
    const next = render(request("reply"));
    await expect(slow).rejects.toThrow();
    expect(await next).toMatchObject({ width: 1 });
  });
});
