import { describe, expect, test } from "bun:test";
import { base64ToBlob } from "./rendered.util";

describe("base64ToBlob", () => {
  test("decodes bytes as is", async () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff]);
    const blob = base64ToBlob(
      Buffer.from(bytes).toString("base64"),
      "image/png",
    );
    expect(blob.type).toBe("image/png");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
  });
});
