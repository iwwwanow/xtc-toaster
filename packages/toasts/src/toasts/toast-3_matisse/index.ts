import { parseToastGraph } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";
import json from "./toast.json";

// parsed on import — a broken preset fails here, not in the ui
export const toast3matisse: ToastGraph = parseToastGraph(json);
