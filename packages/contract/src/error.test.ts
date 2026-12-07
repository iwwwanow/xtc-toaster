import { describe, expect, test } from "bun:test";
import { ERROR_PARAMS, ErrorKeySchema, UserMessageSchema } from "./error";

describe("error registry", () => {
  test("every key is namespaced and declares each placeholder once", () => {
    for (const [key, params] of Object.entries(ERROR_PARAMS)) {
      expect(key, key).toMatch(/^[a-z]+\.[a-z_]+$/);
      expect(new Set(params).size, key).toBe(params.length);
    }
  });

  test("a message carries the key and its values, an unknown key is refused", () => {
    const message = { key: "error.layer_limit", params: { max: 4 } } as const;
    expect(UserMessageSchema.parse(message)).toEqual(message);
    expect(UserMessageSchema.safeParse({ key: "error.nope" }).success).toBe(false);
    expect(ErrorKeySchema.options).toContain("upload.too_large");
  });
});
