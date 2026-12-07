import { UPLOAD_MAX_MEGAPIXELS } from "@xtc-toaster/contract";
import {
  EmptyFlowUseCase,
  FromToastFileUseCase,
  SaveEditorUseCase,
  ToastFileError,
  UploadImageUseCase,
  type ImageUploadPort,
  type PersistRepository,
} from "../../../application";
import { t } from "../../localization";
import type { Session } from "./editor.store.svelte";

const UPLOAD_ERRORS: Record<string, string> = {
  // the server checks megapixels and bytes; MP read like MB (the sister's test), so one number in MB: a photo
  // jpeg is ≈ 0.5 MB per MP — the pixel limit binds first. Approximate: a png of the same size passes at several MB
  "too-large": t("store.uploadTooLarge", { megapixels: UPLOAD_MAX_MEGAPIXELS * 0.5 }),
  "unsupported-format": t("store.uploadUnsupportedFormat"),
};

// The editor's files and the server: the toast is saved (persist), a picture is uploaded, a toast is imported or
// cleared. A replaced graph is arranged by Editor.
export class IoState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }
  readonly persist: PersistRepository;
  readonly uploadPort: ImageUploadPort;
  private readonly saveEditorUseCase: SaveEditorUseCase;
  private readonly uploadImageUseCase: UploadImageUseCase;
  private readonly emptyFlow = new EmptyFlowUseCase();
  private readonly fromToastFile = new FromToastFileUseCase();

  constructor(session: Session) {
    this.store = session;
    this.persist = session.persist;
    this.uploadPort = session.uploadPort;
    this.saveEditorUseCase = new SaveEditorUseCase(session.repository, this.persist);
    this.uploadImageUseCase = new UploadImageUseCase(session.repository, this.uploadPort);
  }

  uploading = $state(false);
  // shown in the input node — a rejected upload otherwise looks like the picture just did not change
  uploadError = $state<string | null>(null);
  // shown in the right panel under the import button
  importError = $state<string | null>(null);
  // bumped when the graph is replaced as a whole (import, clear) — Editor arranges it (elk) and fits the view
  replaced = $state(0);

  // the editor survives a reload: what is on screen is saved, and the same settled moment is a step of undo history
  save() {
    this.saveEditorUseCase.execute();
    this.session.recordHistory();
  }

  // true — the picture is in the input node now
  async upload(file: File): Promise<boolean> {
    this.uploading = true;
    try {
      await this.uploadImageUseCase.execute(file);
      this.uploadError = null;
      return true;
    } catch (error) {
      console.error("upload failed", error);
      this.uploadError =
        (error instanceof Error && UPLOAD_ERRORS[error.message]) ||
        t("store.uploadFailed");
      return false;
    } finally {
      this.uploading = false;
    }
  }

  // input → output, the picture stays
  clearGraph() {
    this.session.recordHistory(); // an edit still settling stays a step of its own
    this.session.flow.setFlow(this.emptyFlow.execute(this.session.graph.imageId));
    this.session.playback.stop();
    this.session.playback.setPlayhead(0);
    this.replaced++;
    this.session.recordHistory();
  }

  // true — the graph is replaced, the layout rebuilt; the uploaded picture stays
  async importToast(file: File): Promise<boolean> {
    try {
      const flow = this.fromToastFile.execute(await file.text(), this.session.graph.imageId);
      this.session.recordHistory();
      this.session.flow.setFlow(flow);
      this.session.playback.stop();
      this.session.playback.setPlayhead(0);
      this.replaced++;
      this.session.recordHistory();
      this.importError = null;
      return true;
    } catch (error) {
      if (!(error instanceof ToastFileError))
        console.error("toast import failed", error);
      this.importError =
        error instanceof ToastFileError ? error.message : t("store.importFailed");
      return false;
    }
  }
}
