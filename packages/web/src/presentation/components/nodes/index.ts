import type { NodeTypes } from "@xyflow/svelte";
import AnimationNode from "./animation-node.component.svelte";
import BlurNode from "./blur-node.component.svelte";
import ChannelNode from "./channel-node.component.svelte";
import ColorNoiseNode from "./color-noise-node.component.svelte";
import CornersNode from "./corners-node.component.svelte";
import DelayNode from "./delay-node.component.svelte";
import FactorNode from "./factor-node.component.svelte";
import FillNode from "./fill-node.component.svelte";
import GroupInputNode from "./group-input-node.component.svelte";
import GroupNode from "./group-node.component.svelte";
import GroupOutputNode from "./group-output-node.component.svelte";
import InputNode from "./input-node.component.svelte";
import LayersNode from "./layers-node.component.svelte";
import MatrixNode from "./matrix-node.component.svelte";
import MoveNode from "./move-node.component.svelte";
import OpacityNode from "./opacity-node.component.svelte";
import OutputNode from "./output-node.component.svelte";
import RotateNode from "./rotate-node.component.svelte";
import ScaleNode from "./scale-node.component.svelte";
import SelectBrightNode from "./select-bright-node.component.svelte";
import SelectColorNode from "./select-color-node.component.svelte";
import SelectVividNode from "./select-vivid-node.component.svelte";
import SkewNode from "./skew-node.component.svelte";
import TintNode from "./tint-node.component.svelte";
import Turn3dNode from "./turn3d-node.component.svelte";
import ValueNode from "./value-node.component.svelte";

// one component per contract node type
export const nodeTypes = {
  input: InputNode,
  selectColor: SelectColorNode,
  selectVivid: SelectVividNode,
  selectBright: SelectBrightNode,
  channel: ChannelNode,
  fill: FillNode,
  tint: TintNode,
  colorNoise: ColorNoiseNode,
  opacity: OpacityNode,
  blur: BlurNode,
  move: MoveNode,
  rotate: RotateNode,
  scale: ScaleNode,
  skew: SkewNode,
  turn3d: Turn3dNode,
  corners: CornersNode,
  matrix: MatrixNode,
  layers: LayersNode,
  animation: AnimationNode,
  delay: DelayNode,
  value: ValueNode,
  factor: FactorNode,
  group: GroupNode,
  groupInput: GroupInputNode,
  groupOutput: GroupOutputNode,
  output: OutputNode,
} satisfies NodeTypes;
