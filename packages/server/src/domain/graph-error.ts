import type { ErrorKey, ErrorParams, NodeId } from "@xtc-toaster/contract";

// becomes render-error: the key and its values cross the boundary, the text lives in web's localization (arch-txt-02);
// nodeId points the client at the node to highlight
export class GraphError extends Error {
  constructor(
    readonly key: ErrorKey,
    readonly options: { params?: ErrorParams; nodeId?: NodeId } = {},
  ) {
    super(key);
  }

  get nodeId(): NodeId | undefined {
    return this.options.nodeId;
  }
}
