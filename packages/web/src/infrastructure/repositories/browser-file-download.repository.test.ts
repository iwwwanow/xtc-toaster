import { describe, expect, test } from "bun:test";
import { outputFileName } from "./browser-file-download.repository";

describe("outputFileName", () => {
  test("xtc-toaster_<YYYYMMDD-HHmmss>.<ext> in local time", () => {
    const date = new Date(2026, 9, 9, 7, 5, 3);
    expect(outputFileName("png", date)).toBe("xtc-toaster_20261009-070503.png");
  });
});
