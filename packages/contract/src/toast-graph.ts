import { z } from "zod";
import type { ErrorKey, ErrorParams } from "./error";
import { RawToastGraphSchema, type GroupId, type NodeId, type ToastGraph } from "./graph";
import { validateGraph, type GraphIssue } from "./validate";

// The entry point for anything that must be a sound toast — a file, a ws message, a stored editor. zod checks the
// shape (RawToastGraphSchema); the link rules zod can't express (cycles, one link per handle, one input / output, the
// groups) run as a superRefine through validateGraph, so a parsed graph is either sound or the parse throws.
// `validateGraph` stays public: web's canConnect judges a link without a schema parse on every pointer move.
export const ToastGraphSchema = RawToastGraphSchema.superRefine((graph, ctx) => {
  const issue = validateGraph(graph);
  if (!issue) return;
  // the node's index when it is at the root — the server reads the path too; a node inside a group definition (or a
  // group issue) has no root index, `nodeId` / `group` in params is all it carries
  const index = issue.nodeId === undefined ? -1 : graph.nodes.findIndex(({ id }) => id === issue.nodeId);
  ctx.addIssue({
    code: "custom",
    path: index < 0 ? [] : ["nodes", index],
    message: issue.key,
    params: {
      key: issue.key,
      ...(issue.params && { params: issue.params }),
      ...(issue.nodeId && { nodeId: issue.nodeId }),
      ...(issue.group && { group: issue.group }),
    },
  });
});

// throws ZodError
export const parseToastGraph = (data: unknown): ToastGraph => ToastGraphSchema.parse(data);

// what a failed parse says when it is a link rule rather than the shape: the first issue a superRefine added, its key
// and where it points (ZodError alone gives only a path). null — not a ZodError or a plain shape issue
export const graphIssueFromZod = (error: unknown): GraphIssue | null => {
  if (!(error instanceof z.ZodError)) return null;
  for (const issue of error.issues) {
    // `params` is on the raw issue zod keeps (the typed union drops it)
    const { params } = issue as { params?: Record<string, unknown> };
    const { key, params: issueParams, nodeId, group } = (params ?? {}) as {
      key?: ErrorKey;
      params?: ErrorParams;
      nodeId?: NodeId;
      group?: GroupId;
    };
    if (!key) continue;
    return {
      key,
      ...(issueParams && { params: issueParams }),
      ...(nodeId && { nodeId }),
      ...(group && { group }),
    };
  }
  return null;
};
