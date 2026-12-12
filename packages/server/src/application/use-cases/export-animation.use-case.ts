// The export-animation use case: one cycle of the graph's animation node — its timeline's window — → a gif or an
// mp4. Every frame is the usual render of `graphAtFrame`, written as a png into a sequence on disk — the
// container's memory has no room for the clip (docs/backlog/2026-11-06_animation-frames-in-memory.md) — then the
// assembly port makes the file from it.
import { expandGroups, graphAtFrame, timelineWindow } from "@xtc-toaster/contract";
import type {
  AnimationExport,
  AnimationFormat,
  AnimationNode,
  ToastGraph,
} from "@xtc-toaster/contract";
import type { AnimationAssemblyPort, AnimationLength } from "../ports";
import type { AnimationsRepository } from "../repositories";
import { GraphError } from "../shared/run-graph.util";

// the frame cap when RENDER_MAX_FRAMES is unset
export const RENDER_MAX_FRAMES_DEFAULT = 48;

// the port to the renderer: one frame's graph → a png at `pngPath` (render.worker.ts behind the render queue)
export type RenderFrameTo = (graph: ToastGraph, pngPath: string) => Promise<void>;

export const animationFormat = (graph: ToastGraph): AnimationFormat => graph.export?.format ?? "gif";

// `reps` — whole cycles; `seconds` — rounded to whole cycles (at least one, as the degas script does) unless
// `wholeCycles` is false: then exactly `seconds`, at least one frame
export const animationLength = (
  { fps, frames }: Pick<AnimationNode["data"], "fps" | "frames">,
  { format = "gif", loop }: AnimationExport = {},
): AnimationLength => {
  const cycles = !loop ? 1 : "reps" in loop ? loop.reps : Math.max(1, Math.round(loop.seconds / (frames / fps)));
  const exact = loop && "seconds" in loop && loop.wholeCycles === false;
  if (exact) return { frames: Math.max(1, Math.round(loop.seconds * fps)), plays: 1 };
  if (format === "mp4") return cycles === 1 ? {} : { frames: cycles * frames };
  return loop ? { plays: cycles } : {};
};

export type ExportAnimationDeps = {
  animations: AnimationsRepository;
  assembly: AnimationAssemblyPort;
  renderFrameTo: RenderFrameTo;
  // frames of one export; unset — RENDER_MAX_FRAMES_DEFAULT
  maxFrames?: number;
};

// A failure removes what the job made — the half-written file and the sequence — and goes on as the error it was.
export class ExportAnimationUseCase {
  constructor(private readonly deps: ExportAnimationDeps) {}

  async execute({
    graph,
    onFrame,
  }: {
    graph: ToastGraph;
    // after each rendered frame: `frame` of `frames` done
    onFrame?: (frame: number, frames: number) => void;
  }): Promise<{ name: string }> {
    const node = graph.nodes.find((node): node is AnimationNode => node.type === "animation");
    if (!node) throw new GraphError("error.no_animation");
    const { fps } = node.data;
    // the cap counts what is rendered: the window, wherever it starts
    const { first, count } = timelineWindow(node.data);
    const maxFrames = this.deps.maxFrames ?? RENDER_MAX_FRAMES_DEFAULT;
    if (count > maxFrames) throw new GraphError("error.frame_limit", { params: { max: maxFrames }, nodeId: node.id });

    const format = animationFormat(graph);
    const job = await this.deps.animations.createJob(format);
    try {
      // groups expanded once: a track wired to a group's param drives the inner node's param through the plain
      // graphAtFrame. The sequence is numbered from 0 whatever frame it starts on — it is the file's cycle
      const plain = expandGroups(graph);
      for (let i = 0; i < count; i++) {
        await this.deps.renderFrameTo(graphAtFrame(plain, first + i), this.deps.animations.framePath(job.framesDir, i));
        onFrame?.(i + 1, count);
      }
      await this.deps.assembly.assemble({
        format,
        framesDir: job.framesDir,
        fps,
        outputPath: job.filePath,
        length: animationLength({ fps, frames: count }, graph.export),
      });
    } catch (error) {
      // the failure is the answer: a failed cleanup of its artifacts must not replace it. Whatever is left
      // behind — a half-written file, a sequence — is what the cleanup use case exists for
      await this.deps.animations.removeFile(job.filePath).catch(() => {});
      throw error;
    } finally {
      await this.deps.animations.removeFrames(job.framesDir).catch(() => {});
    }
    return { name: job.name };
  }
}