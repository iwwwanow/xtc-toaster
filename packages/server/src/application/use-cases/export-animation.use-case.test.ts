import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { AnimationNode, ToastGraph } from "@xtc-toaster/contract";
import type { AnimationAssemblyPort } from "../ports";
import type { AnimationJob, AnimationsRepository } from "../repositories";
import { GraphError } from "server/domain";
import { animationLength, ExportAnimationUseCase } from "./export-animation.use-case";

const animation = (data: Partial<AnimationNode["data"]> = {}): AnimationNode => ({
  id: "anim",
  type: "animation",
  data: { fps: 12, frames: 24, tracks: [], ...data },
});

const graph = (node?: AnimationNode, extra: Partial<ToastGraph> = {}): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "out", type: "output", data: {} },
    ...(node ? [node] : []),
  ],
  edges: [{ id: "in-out", source: "in", target: "out" }],
  ...extra,
});

const JOB: AnimationJob = { name: "job-1.gif", framesDir: "/frames/job-1", filePath: "/frames/job-1.gif" };

// the fixture cap: the tests here check the window and the cleanup, not the server's fallback (config.ts)
const MAX_FRAMES = 48;

type Fake = {
  useCase: ExportAnimationUseCase;
  created: string[];
  framesGone: string[];
  filesGone: string[];
  rendered: string[];
  assembled: Array<Parameters<AnimationAssemblyPort["assemble"]>[0]>;
};

const fake = (options: {
  maxFrames?: number;
  renderFails?: boolean;
  assemblyFails?: boolean;
  cleanupFails?: boolean;
} = {}): Fake => {
  const created: string[] = [];
  const framesGone: string[] = [];
  const filesGone: string[] = [];
  const rendered: string[] = [];
  const assembled: Fake["assembled"] = [];

  const animations: AnimationsRepository = {
    createJob: async (format) => {
      created.push(format);
      return JOB;
    },
    framePath: (framesDir, index) => `${framesDir}/frame-${index}`,
    removeFrames: async (framesDir) => {
      if (options.cleanupFails) throw new Error("cleanup failed");
      framesGone.push(framesDir);
    },
    removeFile: async (filePath) => {
      if (options.cleanupFails) throw new Error("cleanup failed");
      filesGone.push(filePath);
    },
    find: async () => null,
    listLeftovers: async () => [],
  };
  const assembly: AnimationAssemblyPort = {
    assemble: async (assemblyOptions) => {
      if (options.assemblyFails) throw new Error("assembly failed");
      assembled.push(assemblyOptions);
    },
  };

  const useCase = new ExportAnimationUseCase({
    animations,
    assembly,
    renderFrameTo: async (_, pngPath) => {
      if (options.renderFails) throw new Error("render failed");
      rendered.push(pngPath);
    },
    maxFrames: options.maxFrames ?? MAX_FRAMES,
  });

  return { useCase, created, framesGone, filesGone, rendered, assembled };
};

describe("animationLength", () => {
  // a cycle of 24 frames at 36 fps is 0.67 s: 15 s → 22.5 → 23 cycles (the degas script's rounding)
  const degas = { fps: 36, frames: 24 };

  test("gif: no loop → forever, reps and seconds → plays of one cycle", () => {
    expect(animationLength(degas)).toEqual({});
    expect(animationLength(degas, { loop: { reps: 3 } })).toEqual({ plays: 3 });
    expect(animationLength(degas, { format: "gif", loop: { seconds: 15 } })).toEqual({ plays: 23 });
    expect(animationLength(degas, { loop: { seconds: 15, wholeCycles: true } })).toEqual({ plays: 23 });
    expect(animationLength({ fps: 12, frames: 24 }, { loop: { seconds: 0.1 } })).toEqual({ plays: 1 });
  });

  test("mp4: no loop → one cycle, reps and seconds → whole cycles as frames in the file", () => {
    expect(animationLength(degas, { format: "mp4" })).toEqual({});
    expect(animationLength(degas, { format: "mp4", loop: { reps: 1 } })).toEqual({});
    expect(animationLength(degas, { format: "mp4", loop: { reps: 3 } })).toEqual({ frames: 72 });
    expect(animationLength(degas, { format: "mp4", loop: { seconds: 15 } })).toEqual({ frames: 23 * 24 });
  });

  test("seconds without whole cycles → exactly that many frames, played once, in both formats", () => {
    const exact = { seconds: 15, wholeCycles: false };
    expect(animationLength(degas, { loop: exact })).toEqual({ frames: 540, plays: 1 });
    expect(animationLength(degas, { format: "mp4", loop: exact })).toEqual({ frames: 540, plays: 1 });
    // shorter than a cycle — the cycle cut; never zero frames
    expect(animationLength(degas, { loop: { seconds: 0.25, wholeCycles: false } })).toEqual({ frames: 9, plays: 1 });
    expect(animationLength(degas, { loop: { seconds: 0.001, wholeCycles: false } })).toEqual({ frames: 1, plays: 1 });
  });
});

describe("export-animation", () => {
  test("no animation node → a graph error, nothing created or rendered", async () => {
    const run = fake();
    const error = await run.useCase.execute({ graph: graph() }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GraphError);
    expect([...run.created, ...run.rendered]).toEqual([]);
  });

  test("more frames than the cap → a graph error on the node, nothing created or rendered", async () => {
    const run = fake({ maxFrames: MAX_FRAMES });
    const error = await run.useCase.execute({ graph: graph(animation({ frames: 49 })) }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GraphError);
    expect(error).toMatchObject({ nodeId: "anim", key: "error.frame_limit", options: { params: { max: MAX_FRAMES } } });
    expect([...run.created, ...run.rendered, ...run.framesGone]).toEqual([]);
  });

  test("the window: only its frames rendered, numbered from 0 in the sequence; the file assembled from them", async () => {
    const run = fake();
    const progress: string[] = [];
    const result = await run.useCase.execute({
      graph: graph(animation({ start: 8, frames: 5 })),
      onFrame: (frame, frames) => progress.push(`${frame}/${frames}`),
    });

    expect(run.rendered).toEqual([0, 1, 2, 3, 4].map((index) => `${JOB.framesDir}/frame-${index}`));
    expect(progress.at(-1)).toBe("5/5");
    expect(run.assembled).toEqual([
      { format: "gif", framesDir: JOB.framesDir, fps: 12, outputPath: JOB.filePath, length: {} },
    ]);
    // the sequence goes, the file stays; the name is the url's last part
    expect(run.framesGone).toEqual([JOB.framesDir]);
    expect(run.filesGone).toEqual([]);
    expect(result).toEqual({ name: JOB.name });
  });

  test("an mp4 export: the format from the graph reaches the assembly, its repeats become frames", async () => {
    const run = fake();
    await run.useCase.execute({
      graph: graph(animation({ frames: 24 }), { export: { format: "mp4", loop: { reps: 2 } } }),
    });

    expect(run.created).toEqual(["mp4"]);
    expect(run.assembled).toEqual([
      { format: "mp4", framesDir: JOB.framesDir, fps: 12, outputPath: JOB.filePath, length: { frames: 48 } },
    ]);
  });

  test.each(["render", "assembly"] as const)("a failed %s: the file and the sequence go, the error stays", async (stage) => {
    const run = fake({ renderFails: stage === "render", assemblyFails: stage === "assembly" });
    const error = await run.useCase.execute({ graph: graph(animation({ frames: 4 })) }).catch((e: unknown) => e);

    expect((error as Error).message).toBe(`${stage} failed`);
    expect(run.filesGone).toEqual([JOB.filePath]);
    expect(run.framesGone).toEqual([JOB.framesDir]);
  });

  test("a cleanup that fails never replaces the error that caused it, nor a finished export", async () => {
    const failed = fake({ assemblyFails: true, cleanupFails: true });
    const error = await failed.useCase.execute({ graph: graph(animation({ frames: 4 })) }).catch((e: unknown) => e);
    expect((error as Error).message).toBe("assembly failed");

    // the clip is made; what is left behind is the cleanup use case's business
    const finished = fake({ cleanupFails: true });
    expect(await finished.useCase.execute({ graph: graph(animation({ frames: 4 })) })).toEqual({ name: JOB.name });
  });
});