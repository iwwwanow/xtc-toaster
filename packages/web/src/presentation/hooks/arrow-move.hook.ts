import type { FlowPosition } from "../../application";

// Arrow keys nudge every selected node: one pixel per press, four with Shift — fine placement on top of the mouse.
// xyflow's own keys move 5 / 20 and only inside its copy of the props, so the workspace keyboard handler takes them
// and writes through move-nodes
const STEP = 1;
const STEP_SHIFT = 4;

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
