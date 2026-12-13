import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { registerSecret } from "../shared";
import { ConsoleLoggerAdapter } from "./console-logger.adapter";

const lines: string[] = [];
const errors: string[] = [];
const spies = [
  spyOn(console, "log").mockImplementation((line: string) => void lines.push(line)),
  spyOn(console, "error").mockImplementation((line: string) => void errors.push(line)),
];

afterEach(() => {
  lines.length = 0;
  errors.length = 0;
  spies.forEach((spy) => spy.mockClear());
});

const ONE_LINE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} (INFO|WARN|ERROR|DEBUG) \[[a-z]+\] .+$/;

describe("console logger", () => {
  test("one event is one line: the timestamp, the level, the tag and every argument", () => {
    new ConsoleLoggerAdapter("server").info("listening on", "http://0.0.0.0:3000");
    expect(lines).toHaveLength(1);
    const line = lines[0]!;
    expect(line).toMatch(ONE_LINE);
    expect(line).toContain(" INFO [server] ");
    expect(line).toContain("listening on http://0.0.0.0:3000");
    expect(errors).toHaveLength(0);
  });

  test("child() tags its own lines and leaves the parent alone", () => {
    const logger = new ConsoleLoggerAdapter("server");
    logger.child("render").info("frame 1");
    logger.warn("slow");
    expect(lines[0]).toContain(" INFO [render] frame 1");
    expect(lines[1]).toContain(" WARN [server] slow");
  });

  test("error goes to stderr, the rest to stdout", () => {
    const logger = new ConsoleLoggerAdapter("server");
    logger.error("render worker exited");
    logger.debug("plan 3 nodes");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(" ERROR [server] render worker exited");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(" DEBUG [server] plan 3 nodes");
  });

  test("every argument is redacted; an error keeps its code and loses its path", () => {
    const secret = "a-registered-secret-value";
    registerSecret(secret);
    const error = Object.assign(new Error(`request ${secret} failed`), {
      code: "ECONNRESET",
      path: `https://example.test/?token=${secret}`,
    });
    new ConsoleLoggerAdapter("server").error("upload failed:", error, { secret });

    expect(errors[0]).toContain("upload failed:");
    expect(errors[0]).toContain("Error: request [REDACTED] failed (code=ECONNRESET)");
    expect(errors[0]).not.toContain(secret);
    // an object is never dumped raw — only its text
    expect(errors[0]).toContain("[object Object]");
  });
});
