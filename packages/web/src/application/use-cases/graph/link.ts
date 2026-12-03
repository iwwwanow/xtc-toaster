import type { GraphEdge } from "@xtc-toaster/contract";
import type { Link } from "../../entities";

// a param link carries a number, not pixels — it has no say in the layout
export const pixelLinks = (edges: readonly GraphEdge[]) =>
  edges.filter(({ sourceHandle }) => sourceHandle === undefined);

// xyflow's own id for a drawn link
export const linkId = ({ source, sourceHandle, target, targetHandle }: Link) =>
  `xy-edge__${source}${sourceHandle ?? ""}-${target}${targetHandle ?? ""}`;
