import type { FlowRoot } from "../../entities";
import type { PersistRepository } from "../../repositories";

// The toast the editor opens with: what persist has, else null — the caller starts from the default toast. The checks
// a saved toast must pass are the adapter's; a save it can't open is no toast, not an error here
export class LoadEditorUseCase {
  constructor(private readonly persist: PersistRepository) {}

  execute(): FlowRoot | null {
    return this.persist.load();
  }
}
