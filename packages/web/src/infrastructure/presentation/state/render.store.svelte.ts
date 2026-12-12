import { instanceOf } from "@xtc-toaster/contract";
import type { ServerMessage } from "@xtc-toaster/contract";
import { RenderFrameUseCase } from "web/application";
import type { RenderSocketPort } from "web/application";
import { nodeLabel } from "../hooks";
import { t } from "../../localization";
import { base64ToBlob, deadline } from "../utils";
import type { MessageParams } from "web/application";
import type { Session } from "./editor.store.svelte";

// a frame comes back in seconds; 60 s of silence is already a stuck server
const RENDER_TIMEOUT_MS = 60_000;

// a key of the contract's error registry (error.ts) — every one is a text here
type ServerMessageKey = Extract<ServerMessage, { type: "render-error" }>["key"];

// The connection to the render socket and the last render: when the server is reachable, the png of the last request
// or the error it answered with. The socket only carries messages; what they show lives here.
export class RenderState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }
  readonly socket: RenderSocketPort;
  private readonly renderFrameUseCase: RenderFrameUseCase;

  // the ids the port handed back: requestId — the last render, an answer under an older id is stale
  private requestId = 0;
  // a render the server never answers: the picture comes back in seconds, 60 s of silence is a stuck server (rel-05).
  // The answer or the closed socket disarms it; an export disarms it too — it drops the render
  private readonly silence = deadline(RENDER_TIMEOUT_MS, () => this.timedOut());

  constructor(session: Session) {
    this.store = session;
    this.socket = session.socket;
    this.renderFrameUseCase = new RenderFrameUseCase(this.socket);
  }

  connected = $state(false);
  // the socket closed (a deploy restarts the container, the network dropped) and is reconnecting —
  // not set before the first open, so the page doesn't flash it on load
  serverUnavailable = $state(false);
  rendering = $state(false);
  // png of the last sent requestId — output shows it, download saves the same bytes
  rendered = $state.raw<{ blob: Blob; url: string } | null>(null);
  // render-error of the last sent requestId — the only error shown in the ui, the rest is console.error; the key
  // names its text, `nodeId` the node to blame
  renderError = $state.raw<{ key: ServerMessageKey; params?: MessageParams; nodeId?: string } | null>(null);

  canRender = $derived(this.connected && this.session.graph.imageId !== null);
  locked = $derived(
    !this.connected ||
      this.session.io.uploading ||
      this.rendering ||
      this.session.export.exporting !== null,
  );

  connect() {
    this.socket.connect({
      open: () => {
        this.connected = true;
        this.serverUnavailable = false;
      },
      close: () => {
        console.error("ws disconnected");
        this.silence.disarm();
        this.connected = false;
        this.serverUnavailable = true;
        // an in-flight response is lost — the graph is re-sent after reconnect
        this.rendering = false;
        this.session.playback.stop();
        if (this.session.export.exporting)
          this.session.export.endExport(t("store.connectionLost"));
      },
      message: (message) => this.receive(message),
    });
  }

  render() {
    this.rendering = true;
    this.requestId = this.renderFrameUseCase.execute(this.session.graph.renderGraph);
    this.silence.arm();
  }

  // an export takes over the socket and the server drops the frame render it interrupted — no answer will come for
  // it, so waiting on one would only invent a timeout
  abandon() {
    this.silence.disarm();
    this.rendering = false;
  }

  // the server did not answer the last render: the same state as its `render-error`, only for the silence
  private timedOut() {
    console.error("render timed out");
    this.rendering = false;
    this.session.playback.stop();
    this.renderError = { key: "error.render_timeout" };
  }

  setRendered(blob: Blob | null) {
    if (this.rendered) URL.revokeObjectURL(this.rendered.url);
    this.rendered = blob && { blob, url: URL.createObjectURL(blob) };
  }

  private receive(message: ServerMessage) {
    if (message.requestId === null)
      return console.error("render-error", message);
    if (message.requestId === this.session.export.exportId)
      return void this.session.export.receiveExport(message);
    if (message.requestId !== this.requestId) return; // stale — a newer request was sent
    if (
      message.type === "animation-progress" ||
      message.type === "animation-rendered"
    )
      return; // an old export's

    this.rendering = false;
    this.silence.disarm();
    if (message.type === "rendered") {
      this.renderError = null;
      this.setRendered(base64ToBlob(message.png, "image/png"));
      if (this.session.playback.playing) this.session.playback.nextAfterFrame();
      return;
    }

    this.session.playback.stop();

    console.error("render-error", message);
    // an issue inside an instance (`<instance>/<inner>`) is shown on the instance
    const nodeId = message.nodeId && instanceOf(this.session.graph.exportGraph, message.nodeId);
    this.renderError = {
      key: message.key,
      ...(message.params && { params: message.params }),
      ...(nodeId && { nodeId }),
    };
    // the old picture no longer matches the graph
    this.setRendered(null);
  }
}
