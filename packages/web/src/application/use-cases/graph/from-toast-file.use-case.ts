import { parseToastGraph, validateGraph, type GraphNode, type ToastGraph } from "@xtc-toaster/contract";
import type { Flow } from "../../entities";
import { toFlow } from "../../mappers/flow.mapper";

// shown in the ui; the details go to console.error
export class ToastFileError extends Error {}

// Same schema as ws messages, plus what the editor relies on: one input, one output, unique ids.
// the picture stays — the current imageId goes into the input
export class FromToastFileUseCase {
  execute(text: string, imageId: string | null): Flow {
    let graph: ToastGraph;
    try {
      graph = parseToastGraph(JSON.parse(text));
    } catch (error) {
      console.error("toast import failed", error);
      throw new ToastFileError(error instanceof SyntaxError ? "not a json file" : "not a toast file");
    }
    const count = (type: GraphNode["type"]) => graph.nodes.filter((node) => node.type === type).length;
    if (count("input") !== 1 || count("output") !== 1) {
      throw new ToastFileError("a toast needs exactly one input and one output");
    }
    if (new Set(graph.nodes.map(({ id }) => id)).size !== graph.nodes.length) throw new ToastFileError("duplicate node id");
    // links the editor would refuse (a cycle, two into one input, …)
    const issue = validateGraph(graph);
    if (issue) throw new ToastFileError(issue.message);

    const nodes = graph.nodes.map((node) => (node.type === "input" ? { ...node, data: { imageId } } : node));
    return toFlow({ ...graph, nodes });
  }
}
