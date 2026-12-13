import { graphIssueFromZod, parseToastGraph } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";
import type { Flow } from "../../entities";
import { FlowMapper } from "../../mappers";
import type { Message, MessageKey, MessageParams } from "../../localization";

// shown in the ui by its key; the details go to console.error
export class ToastFileError extends Error implements Message {
  constructor(
    readonly key: MessageKey,
    readonly params?: MessageParams,
  ) {
    super(key);
  }
}

// A toast file is the same schema as ws messages: parseToastGraph runs the link rules too (one input, one output,
// unique ids, no cycles — validateGraph through the schema's superRefine), so a parsed graph is sound as is.
// the picture stays — the current imageId goes into the input
export class FromToastFileUseCase {
  execute(text: string, imageId: string | null): Flow {
    let graph: ToastGraph;
    try {
      graph = parseToastGraph(JSON.parse(text));
    } catch (error) {
      console.error("toast import failed", error);
      // a link rule names itself and its node; the shape of the file — one generic "not a toast"
      const issue = graphIssueFromZod(error);
      if (issue) throw new ToastFileError(issue.key, issue.params);
      throw new ToastFileError(error instanceof SyntaxError ? "toast.not_json" : "toast.not_toast");
    }

    const nodes = graph.nodes.map((node) => (node.type === "input" ? { ...node, data: { imageId } } : node));
    return FlowMapper.toFlow({ ...graph, nodes });
  }
}
