import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { imageFileToRawData } from "@xtc-toaster/lib/infrastructure";
import type { PixelNode } from "server/domain";
import { cornersQuad, focalLengthPx, LibRenderAdapter, percentPx } from "./lib-render.adapter";

const FIXTURE_PATH = resolve(import.meta.dirname, "../../../../lib/tests/fixtures/poppies.jpg");
const adapter = new LibRenderAdapter();

const pixelNode = (type: string, data: object): PixelNode => ({ id: "n", type, data }) as PixelNode;

const untouched = {
  topLeftX: 0,
  topLeftY: 0,
  topRightX: 100,
  topRightY: 0,
  bottomRightX: 100,
  bottomRightY: 100,
  bottomLeftX: 0,
  bottomLeftY: 100,
};

describe("contract units → lib", () => {
  test.each([
    [50, 250, 125],
    [-100, 359, -359],
    [0, 250, 0],
  ])("percentPx: %p %% of %p px → %p px", (percent, size, px) => {
    expect(percentPx(percent, size)).toBe(px);
  });

  test.each([
    ["landscape — across the width", { width: 360, height: 240 }],
    ["portrait — across the height", { width: 240, height: 360 }],
    ["square", { width: 360, height: 360 }],
  ])("focalLengthPx: 36 mm spans the larger side — %s", (_, dimensions) => {
    expect(focalLengthPx(36, dimensions)).toBe(360);
    expect(focalLengthPx(50, dimensions)).toBe(500);
  });

  test("cornersQuad: 0 / 100 % land on the first / last pixel — the identity", () => {
    expect(cornersQuad(untouched, { width: 250, height: 359 })).toEqual([
      { x: 0, y: 0 },
      { x: 249, y: 0 },
      { x: 249, y: 358 },
      { x: 0, y: 358 },
    ]);
  });

  test("cornersQuad: percent of the size, past the frame too", () => {
    const [topLeft] = cornersQuad({ ...untouched, topLeftX: -50, topLeftY: 50 }, { width: 101, height: 201 });
    expect(topLeft).toEqual({ x: -50, y: 100 });
  });
});

describe("LibRenderAdapter.apply", () => {
  const blank = (width: number, height: number) => new Uint8ClampedArray(width * height * 4);

  test("fill writes the colour, alpha included", () => {
    const result = adapter.apply(pixelNode("fill", { color: "#ff0000" }), blank(2, 2), { width: 2, height: 2 });
    expect([...result.slice(0, 4)]).toEqual([255, 0, 0, 255]);
  });

  test("tint keeps the alpha", () => {
    const pixels = new Uint8ClampedArray([10, 20, 30, 128, 10, 20, 30, 128]);
    const result = adapter.apply(pixelNode("tint", { color: "#0000ff" }), pixels, { width: 2, height: 1 });
    expect([...result.slice(0, 4)]).toEqual([0, 0, 255, 128]);
  });

  test("an op that replaces the buffer hands back the new one", () => {
    const pixels = new Uint8ClampedArray([10, 20, 30, 255, 10, 20, 30, 255]);
    const result = adapter.apply(pixelNode("colorNoise", { deviationCoefficient: 0.5 }), pixels, { width: 2, height: 1 });
    expect(result).toBeInstanceOf(Uint8ClampedArray);
    expect(result).not.toBe(pixels);
  });

  test("corners: the untouched quad on the picture is the identity", async () => {
    const { data, width, height } = await imageFileToRawData(FIXTURE_PATH);
    const result = adapter.apply(pixelNode("corners", untouched), new Uint8ClampedArray(data), { width, height });
    expect(Bun.hash(result)).toBe(Bun.hash(data));
  });
});

describe("LibRenderAdapter.compose", () => {
  const row = (data: number[], blendMode: "normal" | "add", opacity = 1) => ({
    data: new Uint8ClampedArray(data),
    opacity,
    blendMode,
  });

  test("rows stack bottom → top", () => {
    const result = adapter.compose(
      [row([255, 0, 0, 255], "normal"), row([0, 0, 255, 255], "normal")],
      { width: 1, height: 1 },
    );
    expect([...result]).toEqual([0, 0, 255, 255]);
  });

  test("blend modes and the accumulated opacity reach lib", () => {
    const result = adapter.compose(
      [row([255, 0, 0, 255], "normal"), row([0, 0, 255, 255], "add", 0.5)],
      { width: 1, height: 1 },
    );
    expect([...result]).toEqual([255, 0, 128, 255]);
  });
});
