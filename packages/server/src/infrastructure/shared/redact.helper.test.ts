import { describe, expect, test } from "bun:test";
import { describeError, redact, registerPattern, registerSecret } from "./redact.helper";

// The registry is the module's state: these tests register into the same one the adapter reads.
const ODD_SECRET = "not-a-token-shaped-secret-value";

describe("redact", () => {
  test("leaves ordinary text alone", () => {
    const line = "render 7 | layers 4 | 250x359 | 5.4s";
    expect(redact(line)).toBe(line);
  });

  test("masks a registered secret wherever it appears", () => {
    registerSecret(ODD_SECRET);
    expect(redact(`token is ${ODD_SECRET}`)).toBe("token is [REDACTED]");
    expect(redact(`${ODD_SECRET} and again ${ODD_SECRET}`).match(/\[REDACTED\]/g)).toHaveLength(2);
  });

  test("a registered pattern keeps a harmless prefix when the replacement says so", () => {
    registerPattern(/bot[0-9]+:[A-Za-z0-9_-]{10,}/, (match) => `${match.slice(0, match.indexOf(":"))}:[REDACTED]`);
    expect(redact("https://example.test/bot12345:abcdefghijkl").endsWith("bot12345:[REDACTED]")).toBe(true);
  });
});

describe("describeError", () => {
  test("a thrown value keeps its name, message and code", () => {
    const error = Object.assign(new Error("connect failed"), { code: "ECONNREFUSED" });
    expect(describeError(error)).toBe("Error: connect failed (code=ECONNREFUSED)");
  });

  test("the url-bearing `path` is left out — it may carry credentials", () => {
    const error = Object.assign(new Error("request failed"), { path: "https://example.test/x?token=abc" });
    const described = describeError(error);
    expect(described).toBe("Error: request failed");
    expect(described).not.toContain("token=abc");
  });

  test("a value that is not an error becomes its text, redacted", () => {
    registerSecret(ODD_SECRET);
    expect(describeError(ODD_SECRET)).toBe("[REDACTED]");
  });
});
