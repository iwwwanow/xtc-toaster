import { parseToastGraph, validateGraph } from "@xtc-toaster/contract";
import type { GraphNode, ToastGraph } from "@xtc-toaster/contract";
import type { Flow } from "../../entities";
import { FlowMapper } from "../../mappers/flow.mapper";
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

// Same schema as ws messages, plus what the editor relies on: one input, one output, unique ids.
// the picture stays — the current imageId goes into the input
export class FromToastFileUseCase {
  execute(text: string, imageId: string | null): Flow {
    let graph: ToastGraph;
    try {
      graph = parseToastGraph(JSON.parse(text));
    } catch (error) {
      console.error("toast import failed", error);
      throw new ToastFileError(error instanceof SyntaxError ? "toast.not_json" : "toast.not_toast");
    }
    const count = (type: GraphNode["type"]) => graph.nodes.filter((node) => node.type === type).length;
    if (count("input") !== 1 || count("output") !== 1) {
      throw new ToastFileError("error.one_input_output");
    }
    if (new Set(graph.nodes.map(({ id }) => id)).size !== graph.nodes.length) throw new ToastFileError("error.duplicate_node");
    // links the editor would refuse (a cycle, two into one input, …)
    const issue = validateGraph(graph);
    if (issue) throw new ToastFileError(issue.key, issue.params);

    const nodes = graph.nodes.map((node) => (node.type === "input" ? { ...node, data: { imageId } } : node));
    return FlowMapper.toFlow({ ...graph, nodes });
  }
}
