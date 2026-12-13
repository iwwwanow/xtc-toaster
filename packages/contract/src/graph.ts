import { z } from "zod";
import { LAYER_NAME_MAX, TOAST_GRAPH_VERSION } from "./constants";
import { ANIMATION_FPS, BLEND_MODES, CHANNELS, DELAY_FRAMES, PARAMS, type ParamBounds } from "./params";

const ranged = ({ min, max }: ParamBounds) => z.number().min(min).max(max);

const uniqueIds = (what: string) => (rows: { id: string }[], ctx: z.RefinementCtx) => {
  rows.forEach(({ id }, index) => {
    if (rows.findIndex((row) => row.id === id) !== index)
      ctx.addIssue({ code: "custom", path: [index, "id"], message: `duplicate ${what} id` });
  });
};

export const NodeIdSchema = z.string().min(1);
export type NodeId = z.infer<typeof NodeIdSchema>;

// server builds a file path from it — must stay a uuid
export const ImageIdSchema = z.uuid();
export type ImageId = z.infer<typeof ImageIdSchema>;

// An entity's own id — a layer row, an animation track, a delay row, a link, a group definition. A plain string, no
// brand: an animation track's id is also the id of its xyflow handle (a `targetHandle` is a string). The types derive
// from the entities — `LayerRow["id"]`, … — and are declared with them below
export const LayerRowIdSchema = z.string().min(1);
export const AnimationTrackIdSchema = z.string().min(1);
export const DelayRowIdSchema = z.string().min(1);
export const GraphEdgeIdSchema = z.string().min(1);
export const GroupIdSchema = z.string().min(1);

export const InputNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("input"),
  data: z.object({ imageId: ImageIdSchema.nullable() }),
});

export const HueNoiseNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("colorNoise"),
  data: z.object({ deviationCoefficient: ranged(PARAMS.colorNoise.deviationCoefficient) }),
});

export const HueMaskNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("selectColor"),
  data: z.object({ hue: ranged(PARAMS.selectColor.hue), tolerance: ranged(PARAMS.selectColor.tolerance) }),
});

export const YRotationNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("turn3d"),
  data: z.object({
    angle: ranged(PARAMS.turn3d.angle),
    focalLength: ranged(PARAMS.turn3d.focalLength),
  }),
});

export const BlurNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("blur"),
  data: z.object({ radius: ranged(PARAMS.blur.radius) }),
});

export const SaturationMaskNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("selectVivid"),
  data: z.object({
    saturation: ranged(PARAMS.selectVivid.saturation),
    tolerance: ranged(PARAMS.selectVivid.tolerance),
  }),
});

export const ValueMaskNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("selectBright"),
  data: z.object({ value: ranged(PARAMS.selectBright.value), tolerance: ranged(PARAMS.selectBright.tolerance) }),
});

export const ChannelNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("channel"),
  data: z.object({ channel: z.enum(CHANNELS) }),
});

export const MoveNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("move"),
  data: z.object({ x: ranged(PARAMS.move.x), y: ranged(PARAMS.move.y) }),
});

export const RotateNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("rotate"),
  data: z.object({ angle: ranged(PARAMS.rotate.angle) }),
});

export const ScaleNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("scale"),
  data: z.object({ x: ranged(PARAMS.scale.x), y: ranged(PARAMS.scale.y) }),
});

export const SkewNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("skew"),
  data: z.object({ x: ranged(PARAMS.skew.x), y: ranged(PARAMS.skew.y) }),
});

export const CornersNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("corners"),
  data: z.object(
    Object.fromEntries(Object.entries(PARAMS.corners).map(([name, bounds]) => [name, ranged(bounds)])) as {
      [K in keyof typeof PARAMS.corners]: z.ZodNumber;
    },
  ),
});

// 3×3, row-major, px of the image, lib convention: [x, y, 1] · H — the translation is the last row.
// No bounds: any finite numbers; a singular matrix is a render-error on the node
export const MatrixNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("matrix"),
  data: z.object({ matrix: z.array(z.number()).length(9) }),
});

// #rrggbb — what <input type="color"> gives
const HexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i);

export const FillNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("fill"),
  data: z.object({ color: HexColorSchema }),
});

export const TintNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("tint"),
  data: z.object({ color: HexColorSchema }),
});

export const OpacityNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("opacity"),
  data: z.object({ opacity: ranged(PARAMS.opacity.opacity) }),
});

// a layer row: its own target handle (id) and blend mode; name — set by the user, none → derived from
// the id (it moves with the row); visible: false — skipped like an unlinked row
export const LayerRowSchema = z.object({
  id: LayerRowIdSchema,
  blendMode: z.enum(BLEND_MODES),
  name: z.string().min(1).max(LAYER_NAME_MAX).optional(),
  visible: z.boolean().optional(),
});

// layers top first; no max here — the cap is a server env (RENDER_MAX_LAYERS), per render
export const LayersNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("layers"),
  data: z.object({
    layers: z.array(LayerRowSchema).min(1).superRefine(uniqueIds("layer")),
  }),
});

// how a track's value goes from each key to the next (19.11, one for the whole track — the user): `linear` — evenly;
// `constant` — it holds until the next key, then jumps; `ease-in` — starts slow, `ease-out` — ends slow,
// `ease-in-out` — both (cubic, never past either key)
export const INTERPOLATIONS = ["linear", "constant", "ease-in", "ease-out", "ease-in-out"] as const;
export const InterpolationSchema = z.enum(INTERPOLATIONS);

// a value on a frame; frames count from 0, as the playhead. May lie past the node's `frames` and out of the linked
// param's bounds: see validateGraph, graphAtFrame
export const AnimationKeySchema = z.object({ frame: z.int().min(0), value: z.number() });

// keys in any order; the param a track animates is the link into it (source + sourceHandle → targetHandle = id);
// `interpolation` — between every two keys of it, absent — linear
export const AnimationTrackSchema = z.object({
  id: AnimationTrackIdSchema,
  keys: z.array(AnimationKeySchema),
  interpolation: InterpolationSchema.optional(),
});

// one or the other, absent — the format's default. Strict: a plain object would drop one of the two in silence.
// `seconds` rounds to whole cycles unless `wholeCycles` is false — then exactly `seconds`, the last cycle cut
export const AnimationLoopSchema = z.union([
  z.strictObject({ reps: z.int().min(1) }),
  z.strictObject({ seconds: z.number().positive(), wholeCycles: z.boolean().optional() }),
]);

export const ANIMATION_FORMATS = ["gif", "mp4"] as const;
export const AnimationFormatSchema = z.enum(ANIMATION_FORMATS);

// how `render-animation` writes the file — the toast's, not the animation node's: the node is the timeline.
// Absent format — gif, absent loop — the format's default (gif: forever, mp4: one cycle). The frames are the
// timeline's window (AnimationNode `start` / `frames`)
export const AnimationExportSchema = z.object({
  format: AnimationFormatSchema.optional(),
  loop: AnimationLoopSchema.optional(),
});

// no pixels in or out: the output's ancestry never reaches it, a frame is the graph with values put into `data`
// (graphAtFrame). No max frames here — the cap is a server env (RENDER_MAX_FRAMES), per render. The timeline's window
// (19.11, blender's start / end): `frames` frames from `start` (absent — 0) — what plays, renders and exports; keys
// may lie before and after it (a run-up a delay reads). `cycle` (19.11): the window goes round — a track read before
// its first frame or past its last (through a delay) reads the cycle before or after, `frames` apart, instead of
// holding its first or last key: delayed copies of one track make a seamless loop (a trail — a layer born every
// `frames / n`); absent — off
export const AnimationNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("animation"),
  data: z.object({
    fps: z.int().min(ANIMATION_FPS.min).max(ANIMATION_FPS.max),
    start: z.int().min(0).optional(),
    frames: z.int().min(1),
    tracks: z.array(AnimationTrackSchema).superRefine(uniqueIds("track")),
    cycle: z.boolean().optional(),
  }),
});

// a row: one param in, one track (the next delay, a value, a factor) out, both handles named by the row's id
export const DelayRowSchema = z.object({ id: DelayRowIdSchema });

// shifts the animation of the params wired through it: param → a row → a track, the param reads the track
// `frames` later (graphAtFrame); → a value or a factor — it takes their number `frames` later (18.11). One shift for every row — several params under one delay. No pixels in or out:
// like the animation node, the output's ancestry never reaches it. An unlinked row is allowed, like a layers row
export const DelayNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("delay"),
  data: z.object({
    frames: z.int().min(DELAY_FRAMES.min).max(DELAY_FRAMES.max),
    rows: z.array(DelayRowSchema).superRefine(uniqueIds("row")),
  }),
});

// one number for the params wired into it: param → value, the param takes the value (graphAtFrame), clamped to its
// bounds. Many params into its one input; no pixels in or out. Its own `value` is a param: animated, or wired into
// another value
export const ValueNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("value"),
  data: z.object({ value: ranged(PARAMS.value.value) }),
});

// a share of the range for the params wired into it: param → factor, the param takes min + factor · (max − min) of its
// own bounds (graphAtFrame). Wired like a value: many params into its one input, its own `factor` is a param
export const FactorNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("factor"),
  data: z.object({ factor: ranged(PARAMS.factor.factor) }),
});

// an instance of a group (journal/backlog/sprints/sprint-5.spec.md, «node groups»): `group` — the definition's id; `params` — this
// instance's own values of the exposed params by the group input's row id, a missing one — the inner node's value.
// Linked: an edit inside changes every instance. One pixel in, one out, a param output per exposed param (the row id)
export const GroupNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("group"),
  data: z.object({ group: GroupIdSchema, params: z.record(z.string().min(1), z.number()).optional() }),
});

// a group input's row: one inner param wired into it (inner.param → groupInput:<row id>) is exposed on the instance
export const GroupInputRowSchema = z.object({ id: z.string().min(1) });

// inside a group's definition only: where the instance's pixel input comes in, where its output leaves. The group
// input's rows expose params, like a delay's: one param per row, an unwired row exposes nothing
export const GroupInputNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("groupInput"),
  data: z.object({ rows: z.array(GroupInputRowSchema).superRefine(uniqueIds("row")) }),
});
export const GroupOutputNodeSchema = z.object({ id: NodeIdSchema, type: z.literal("groupOutput"), data: z.object({}) });

export const OutputNodeSchema = z.object({
  id: NodeIdSchema,
  type: z.literal("output"),
  data: z.object({}),
});

export const GraphNodeSchema = z.discriminatedUnion("type", [
  InputNodeSchema,
  HueNoiseNodeSchema,
  HueMaskNodeSchema,
  YRotationNodeSchema,
  BlurNodeSchema,
  SaturationMaskNodeSchema,
  ValueMaskNodeSchema,
  ChannelNodeSchema,
  MoveNodeSchema,
  RotateNodeSchema,
  ScaleNodeSchema,
  SkewNodeSchema,
  CornersNodeSchema,
  MatrixNodeSchema,
  FillNodeSchema,
  TintNodeSchema,
  OpacityNodeSchema,
  LayersNodeSchema,
  AnimationNodeSchema,
  DelayNodeSchema,
  ValueNodeSchema,
  FactorNodeSchema,
  GroupNodeSchema,
  GroupInputNodeSchema,
  GroupOutputNodeSchema,
  OutputNodeSchema,
]);
export type GraphNode = z.infer<typeof GraphNodeSchema>;
export type InputNode = z.infer<typeof InputNodeSchema>;
export type HueNoiseNode = z.infer<typeof HueNoiseNodeSchema>;
export type HueMaskNode = z.infer<typeof HueMaskNodeSchema>;
export type YRotationNode = z.infer<typeof YRotationNodeSchema>;
export type BlurNode = z.infer<typeof BlurNodeSchema>;
export type SaturationMaskNode = z.infer<typeof SaturationMaskNodeSchema>;
export type ValueMaskNode = z.infer<typeof ValueMaskNodeSchema>;
export type ChannelNode = z.infer<typeof ChannelNodeSchema>;
export type MoveNode = z.infer<typeof MoveNodeSchema>;
export type RotateNode = z.infer<typeof RotateNodeSchema>;
export type ScaleNode = z.infer<typeof ScaleNodeSchema>;
export type SkewNode = z.infer<typeof SkewNodeSchema>;
export type CornersNode = z.infer<typeof CornersNodeSchema>;
export type MatrixNode = z.infer<typeof MatrixNodeSchema>;
export type FillNode = z.infer<typeof FillNodeSchema>;
export type TintNode = z.infer<typeof TintNodeSchema>;
export type OpacityNode = z.infer<typeof OpacityNodeSchema>;
export type LayersNode = z.infer<typeof LayersNodeSchema>;
export type LayerRow = z.infer<typeof LayerRowSchema>;
export type BlendMode = LayerRow["blendMode"];
export type AnimationNode = z.infer<typeof AnimationNodeSchema>;
export type AnimationTrack = z.infer<typeof AnimationTrackSchema>;
export type AnimationKey = z.infer<typeof AnimationKeySchema>;
export type Interpolation = z.infer<typeof InterpolationSchema>;
export type AnimationLoop = z.infer<typeof AnimationLoopSchema>;
export type AnimationFormat = z.infer<typeof AnimationFormatSchema>;
export type AnimationExport = z.infer<typeof AnimationExportSchema>;
export type DelayNode = z.infer<typeof DelayNodeSchema>;
export type DelayRow = z.infer<typeof DelayRowSchema>;
export type ValueNode = z.infer<typeof ValueNodeSchema>;
export type FactorNode = z.infer<typeof FactorNodeSchema>;
// the nodes that set the params wired into them — a value (its number), a factor (a share of the param's range)
export type DriverNode = ValueNode | FactorNode;
export type GroupNode = z.infer<typeof GroupNodeSchema>;
export type GroupInputNode = z.infer<typeof GroupInputNodeSchema>;
export type GroupInputRow = z.infer<typeof GroupInputRowSchema>;
export const isDriver = (node: GraphNode | undefined): node is DriverNode => node?.type === "value" || node?.type === "factor";
export type OutputNode = z.infer<typeof OutputNodeSchema>;

export const GraphEdgeSchema = z.object({
  id: GraphEdgeIdSchema,
  source: NodeIdSchema,
  target: NodeIdSchema,
  // a param link (into the animation node, a delay, a value or a group input): the param's name, the delay row it
  // leaves or an instance's exposed param (its group input row); a pixel link has no field
  sourceHandle: z.string().min(1).optional(),
  // a layers edge: the layer row it goes into; a param link: the track, the delay row or the group input row (into a
  // value — no field, its one input takes many); every other node has one unnamed handle (no field)
  targetHandle: z.string().min(1).optional(),
});
export type GraphEdge = z.infer<typeof GraphEdgeSchema>;

// a group's definition: its inside — ordinary nodes plus one groupInput and one groupOutput. The params it shows on its
// instances are its links into the group input's rows (exposedParams). The rules zod can't check — validateGraph
export const GroupDefinitionSchema = z.object({
  id: GroupIdSchema,
  name: z.string().min(1).max(LAYER_NAME_MAX),
  nodes: z.array(GraphNodeSchema),
  edges: z.array(GraphEdgeSchema),
});
export type GroupDefinition = z.infer<typeof GroupDefinitionSchema>;

// the entities' ids, derived from them (the schemas above keep the `min(1)`): a plain string, no brand — an animation
// track's id is the xyflow handle id too
export type LayerRowId = LayerRow["id"];
export type AnimationTrackId = AnimationTrack["id"];
export type DelayRowId = DelayRow["id"];
export type GraphEdgeId = GraphEdge["id"];
export type GroupId = GroupDefinition["id"];

// also the toast file format (presets, export / import). The shape only — the link rules are validateGraph, run by
// ToastGraphSchema's superRefine (toast-graph.ts). Raw on purpose: the editor parses its own in-progress graph, which
// may still be mid-edit; a toast file or a ws message goes through parseToastGraph
export const RawToastGraphSchema = z.object({
  version: z.literal(TOAST_GRAPH_VERSION),
  nodes: z.array(GraphNodeSchema),
  edges: z.array(GraphEdgeSchema),
  export: AnimationExportSchema.optional(),
  // node groups' definitions; optional — a toast without groups is unchanged (TOAST_GRAPH_VERSION stays 1)
  groups: z.array(GroupDefinitionSchema).optional(),
});
export type ToastGraph = z.infer<typeof RawToastGraphSchema>;

