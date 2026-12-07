import { describe, expect, test } from "bun:test";
import type { AnimationTrack } from "@xtc-toaster/contract";
import { KeyValueAtUseCase } from "./key-value-at.use-case";

const keyValueAt = new KeyValueAtUseCase();
const track = (): AnimationTrack => ({
  id: "t",
  keys: [
    { frame: 0, value: 0 },
    { frame: 10, value: 10 },
  ],
});

describe("keyValueAt", () => {
  test("a new key takes the value on that frame, an empty track — the param's own", () => {
    expect(keyValueAt.execute(track(), 5, 99)).toBe(5);
    expect(keyValueAt.execute({ id: "t", keys: [] }, 5, 99)).toBe(99);
    expect(keyValueAt.execute({ id: "t", keys: [] }, 5, null)).toBeNull();
  });
});
