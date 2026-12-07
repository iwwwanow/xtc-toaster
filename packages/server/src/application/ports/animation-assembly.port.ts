import type { AnimationFormat } from "@xtc-toaster/contract";

// What the file holds. Only one cycle is ever rendered: `frames` — the frames written into the file (the cycle
// repeated, the last pass cut on a frame; absent — the cycle once), `plays` — how many times a player plays the
// file (gif's loop flag; absent — forever; mp4 has none, its repeats are frames).
export type AnimationLength = { frames?: number; plays?: number };

// The png sequence on disk → the clip. lib and ffmpeg sit behind this port (arch-uc-06, arch-bnd-03); the caller
// owns the paths, the adapter owns the frames' names as it reads them.
export interface AnimationAssemblyPort {
  /** the frames in `framesDir`, in order, → the file at `outputPath` */
  assemble(options: {
    format: AnimationFormat;
    framesDir: string;
    fps: number;
    outputPath: string;
    length: AnimationLength;
  }): Promise<void>;
}