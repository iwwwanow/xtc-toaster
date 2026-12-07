// The page's styles in one place, in one order — the cascade depends on it: uiu first (tokens, reset, typography,
// components), xyflow's base over its reset, the editor's own last. A single module so the order never depends on
// which layout is evaluated first: a layout importing app.css on its own put it before xyflow's base.css, and the
// base's defaults (5px handles, the dark handle color, left/right 0) won over ours.
import "uiu/owo.css";
import "uiu/ai-generated.css";
import "@xyflow/svelte/dist/base.css";
import "./app.css";
