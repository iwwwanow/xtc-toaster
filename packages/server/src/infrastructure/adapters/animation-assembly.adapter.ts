import type { AnimationAssemblyPort } from "server/application";

// The clip out of lib (ffmpeg inside): the sequence through a palette into a gif, or one h264 pass into an mp4.
// lib loads on the first export, not with this module — see image-info.adapter.ts.
export class LibAnimationAssemblyAdapter implements AnimationAssemblyPort {
  async assemble({ format, framesDir, fps, outputPath, length }: Parameters<AnimationAssemblyPort["assemble"]>[0]) {
    const { assembleGifFromFrames, assembleMp4FromFrames } = await import("@xtc-toaster/lib/infrastructure");
    if (format === "mp4") await assembleMp4FromFrames(framesDir, fps, outputPath, length);
    else await assembleGifFromFrames(framesDir, fps, outputPath, length);
  }
}
