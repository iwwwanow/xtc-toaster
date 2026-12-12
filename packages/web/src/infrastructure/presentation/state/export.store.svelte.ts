import { instanceOf } from "@xtc-toaster/contract";
import type { AnimationExport, AnimationFormat, ServerMessage } from "@xtc-toaster/contract";
import { AnimatedParamsUseCase, DownloadFileUseCase, ExportToastUseCase } from "web/application";
import type { FileDownloadPort } from "web/application";
import { nodeLabel } from "../hooks";
import { t } from "../../localization";
import { deadline, errorText } from "../utils";
import type { Session } from "./editor.store.svelte";

const animatedParams = new AnimatedParamsUseCase();

// an export is a job with progress — the deadline moves with every frame, it is not a limit on the whole job
const EXPORT_TIMEOUT_MS = 120_000;

// the file's extension from the url the server made — the format the file was rendered in
const extensionOf = (url: string) => url.slice(url.lastIndexOf(".") + 1);

// Export: the settings that go into the toast, the one running export and the files the ui saves — the rendered png,
// the animated gif / mp4, the toast's .json.
export class ExportState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }
  readonly download: FileDownloadPort;
  private readonly downloadFileUseCase: DownloadFileUseCase;
  private readonly exportToastUseCase: ExportToastUseCase;

  // exportId — the running export; an answer under an older id is stale
  exportId: number | null = null;
  // an export is a long job — the deadline is the silence between two frames, not the job's whole time (rel-05):
  // every animation-progress pushes it back, the result or the end of the export disarms it
  private readonly silence = deadline(EXPORT_TIMEOUT_MS, () => this.timedOut());

  constructor(session: Session) {
    this.store = session;
    this.download = session.downloadPort;
    this.downloadFileUseCase = new DownloadFileUseCase(this.download);
    this.exportToastUseCase = new ExportToastUseCase(session.repository, this.download);
  }

  // how render-animation writes the file (format, loop) — the toast's, saved with it; {} — the defaults
  get exportSettings(): AnimationExport {
    return this.session.repository.export;
  }
  set exportSettings(settings: AnimationExport) {
    this.session.repository.writeExport(settings);
  }
  exportFormat = $derived<AnimationFormat>(this.exportSettings.format ?? "gif");

  // a render-animation running: frames done of frames; null — no export
  exporting = $state.raw<{ frame: number; frames: number } | null>(null);
  // shown under the export button
  exportError = $state<string | null>(null);

  // the button: a picture to render and keys that move something
  canExport = $derived(
    this.session.canRender &&
      !this.session.io.uploading &&
      this.exporting === null &&
      animatedParams.execute(this.session.graph.animated),
  );

  // the export settings change no picture: the frame graph drops them, no render is sent
  setExportSettings(settings: AnimationExport) {
    this.exportSettings = settings;
  }

  // One cycle of the animation node — its timeline's window — as a gif / mp4, rendered on the server frame by frame,
  // then downloaded. Renders wait until it's done (App), the editor is locked; a frame render still waiting in the
  // server's queue is dropped by the export — an already running one answers under its own id
  exportAnimation() {
    const node = this.session.graph.animationNode;
    if (!this.canExport || !node) return;
    this.session.playback.stop();
    this.session.renderStore.abandon(); // the server drops the frame render this export interrupts
    this.exporting = { frame: 0, frames: node.data.frames };
    this.exportError = null;
    this.exportId = this.session.socket.renderAnimation(this.session.graph.exportGraph);
    this.silence.arm();
  }

  async receiveExport(message: ServerMessage) {
    switch (message.type) {
      case "animation-progress":
        this.exporting = { frame: message.frame, frames: message.frames };
        this.silence.arm(); // a frame is done — the export is alive
        return;
      case "animation-rendered":
        // the job is done; its file is a request of its own, with its own limit — a hung GET must not keep the
        // editor locked (rel-05)
        this.silence.disarm();
        try {
          const response = await fetch(message.url, {
            signal: AbortSignal.timeout(EXPORT_TIMEOUT_MS),
          });
          if (!response.ok)
            throw new Error(`GET ${message.url}: ${response.status}`);
          this.downloadFileUseCase.execute(
            await response.blob(),
            extensionOf(message.url),
          );
          this.endExport(null);
        } catch (error) {
          console.error("animation download failed", error);
          this.endExport(t("store.downloadFailed"));
        }
        return;
      case "render-error": {
        console.error("render-animation error", message);
        const node = this.session.flow.rootNodes.find(
          ({ id }) =>
            id === (message.nodeId && instanceOf(this.session.graph.exportGraph, message.nodeId)),
        );
        const text = errorText(message);
        this.endExport(
          node ? `${nodeLabel(node, this.session.flow.groups)}: ${text}` : text,
        );
        return;
      }
      case "rendered":
        return; // never for a render-animation
    }
  }

  endExport(error: string | null) {
    this.silence.disarm();
    this.exportId = null;
    this.exporting = null;
    this.exportError = error;
  }

  // the server went silent in the middle of the export — no progress for the whole deadline
  private timedOut() {
    console.error("render-animation timed out");
    this.endExport(t("error.render_timeout"));
  }

  downloadPng() {
    if (this.session.rendered)
      this.downloadFileUseCase.execute(this.session.rendered.blob, "png");
  }

  exportToast() {
    this.exportToastUseCase.execute();
  }
}
