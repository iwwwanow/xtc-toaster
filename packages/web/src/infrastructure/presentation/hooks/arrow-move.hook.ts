import type { FlowPosition } from "../../../application";

// Arrow keys nudge every selected node: five pixels per press, twenty with Shift — xyflow's own step. Its keys moved
// only its copy of the props, so the workspace keyboard handler takes them and writes through move-nodes
const STEP = 5;
const STEP_SHIFT = 20;

const DIRECTIONS: Record<string, FlowPosition> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
};

// the delta one key press asks for; null — not an arrow
export const arrowDelta = (key: string, shift: boolean): FlowPosition | null => {
  const direction = DIRECTIONS[key];
  if (!direction) return null;
  const step = shift ? STEP_SHIFT : STEP;
  return { x: direction.x * step, y: direction.y * step };
};
