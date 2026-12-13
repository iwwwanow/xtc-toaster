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

  test("the upload's two caps are separate keys: the file's bytes and the picture's pixels", () => {
    expect(ERROR_PARAMS["upload.too_large"]).toEqual(["megabytes"]);
    expect(ERROR_PARAMS["upload.too_many_megapixels"]).toEqual(["megapixels"]);
  });
});
