import type { FileDownloadPort } from "../../ports";
import type { EditorRepository } from "../../repositories";
import { ToToastFileUseCase } from "../graph";

const toToastFile = new ToToastFileUseCase();

// The toast as a file: the graph with its settings, no picture and no ui state — what `import toast` opens again. The
// picture stays on the server; the input keeps only its id
export class ExportToastUseCase {
  constructor(
    private readonly editor: EditorRepository,
    private readonly download: FileDownloadPort,
  ) {}

  execute(): void {
    const { nodes, edges, groups, export: settings } = this.editor.flow;
    const file = toToastFile.execute(nodes, edges, settings ?? {}, groups);
    this.download.save(new Blob([file], { type: "application/json" }), "json");
  }
}
