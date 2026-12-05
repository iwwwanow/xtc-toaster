import type { FlowNode } from "../../entities";
import type { ImageUploadPort } from "../../ports";
import type { EditorRepository } from "../../repositories";

// The picture of the toast: it goes to the server, and the root's input node keeps the id it came back under — the
// picture is the input's data, not a new node, and only the root has an input. The editor's graph stays otherwise, so
// the write is the same toast with that one field changed
export class UploadImageUseCase {
  constructor(
    private readonly editor: EditorRepository,
    private readonly upload: ImageUploadPort,
  ) {}

  async execute(file: File): Promise<void> {
    const imageId = await this.upload.upload(file);
    const { flow } = this.editor;
    if (!flow.nodes.some(({ type }) => type === "input")) return;
    this.editor.write({
      ...flow,
      nodes: flow.nodes.map((node) =>
        node.type === "input" ? ({ ...node, data: { imageId } } as FlowNode) : node,
      ),
    });
  }
}
