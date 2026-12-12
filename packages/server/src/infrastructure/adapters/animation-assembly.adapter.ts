import { assembleGifFromFrames, assembleMp4FromFrames } from "@xtc-toaster/lib/infrastructure";
import type { AnimationAssemblyPort } from "server/application";

// The clip out of lib (ffmpeg inside): the sequence through a palette into a gif, or one h264 pass into an mp4.
export class LibAnimationAssemblyAdapter implements AnimationAssemblyPort {
  async assemble({ format, framesDir, fps, outputPath, length }: Parameters<AnimationAssemblyPort["assemble"]>[0]) {
    if (format === "mp4") await assembleMp4FromFrames(framesDir, fps, outputPath, length);
    else await assembleGifFromFrames(framesDir, fps, outputPath, length);
  }
}