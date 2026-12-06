import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { FromToastFileUseCase, ToastFileError } from "web/application";

const fromToastFile = new FromToastFileUseCase();

// test toasts (tests/toasts/, opened in dev with ?toast=<name>) stay importable as the contract moves;
// broken-* ones are there to be refused. Not a use case (arch-uc-08): its place is the package's tests/
const TOASTS_DIR = resolve(import.meta.dir, "../../../tests/toasts");
const files = readdirSync(TOASTS_DIR).filter((file) => file.endsWith(".json"));

describe("test toasts", () => {
  test("found", () => expect(files.length).toBeGreaterThan(0));

  test.each(files)("%s", (file) => {
    const text = readFileSync(resolve(TOASTS_DIR, file), "utf8");
    if (file.startsWith("broken-"))
      expect(() => fromToastFile.execute(text, null)).toThrow(ToastFileError);
    else expect(() => fromToastFile.execute(text, null)).not.toThrow();
  });
});
