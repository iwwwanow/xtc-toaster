import { readFile, writeFile } from "node:fs/promises";
import { createCanvas, loadImage } from "canvas";
import type { ImageRawDataArray, LayerDimensions } from "../domain/types";
import { decodePixels, encodePng } from "./image-codec";

// File wrapper over image-codec: at scale 1 the bytes go straight to the decoder,
// any other scale keeps the canvas resize path.
export async function imageFileToRawData(
  path: string,
  scale: number = 1.0
): Promise<{ data: ImageRawDataArray } & LayerDimensions> {
  if (scale === 1.0) return decodePixels(await readFile(path));

  const img = await loadImage(path);
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  return { data: data as ImageRawDataArray, width, height };
}

export async function rawDataToImageFile(
  data: ImageRawDataArray,
  dimensions: LayerDimensions,
  outputPath: string
): Promise<void> {
  await writeFile(outputPath, encodePng(data, dimensions));
}
