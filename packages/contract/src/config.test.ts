import { describe, expect, test } from "bun:test";
import { ServerConfigSchema } from "./config";

describe("server config", () => {
  test("the layer cap to the client", () => {
    const config = { renderMaxLayers: 4 };
    expect(ServerConfigSchema.parse(config)).toEqual(config);
  });

  test("a cap that is not a positive integer is refused", () => {
    expect(ServerConfigSchema.safeParse({ renderMaxLayers: 0 }).success).toBe(false);
    expect(ServerConfigSchema.safeParse({ renderMaxLayers: 2.5 }).success).toBe(false);
    expect(ServerConfigSchema.safeParse({ renderMaxLayers: "4" }).success).toBe(false);
    expect(ServerConfigSchema.safeParse({}).success).toBe(false);
  });
});
