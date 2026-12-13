import { clampPlayhead, nextFrame } from "../hooks";
import type { Session } from "./editor.store.svelte";

// The playhead and play: a frame at a time — one is rendered, then the playhead moves on and the next one is
// rendered. A frame is shown no shorter than 1 / fps, but as long as its render takes — no frames rendered ahead
// yet (`journal/backlog/2026-11-06_play-frame-cache-on-client.md`).
export class PlaybackState {
  private readonly store: Session;

  private get session(): Session {
    return this.store;
  }

  constructor(session: Session) {
    this.store = session;
  }

  // ui state, not in the toast; the wanted frame stays while `frames` shrinks and grows back
  private playhead = $state(0);
  frame = $derived(
    this.session.graph.animationNode
      ? clampPlayhead(this.playhead, this.session.graph.animationNode.data)
      : 0,
  );

  // a moved playhead is a new frame → App sends a new render, if the picture changes on it
  setPlayhead(frame: number) {
    this.playhead = frame;
  }

  playing = $state(false);
  private playTimer: ReturnType<typeof setTimeout> | undefined;
  private frameShownAt = 0;

  togglePlay() {
    if (this.playing) return this.stop();
    if (!this.session.graph.animationNode || !this.session.canRender) return;
    this.playing = true;
    this.frameShownAt = performance.now();
    this.nextAfterFrame();
  }

  stop() {
    this.playing = false;
    clearTimeout(this.playTimer);
  }

  nextAfterFrame() {
    const node = this.session.graph.animationNode;
    if (!this.playing || !node || !this.session.canRender) return this.stop();
    const wait = Math.max(
      0,
      1000 / node.data.fps - (performance.now() - this.frameShownAt),
    );
    clearTimeout(this.playTimer);
    this.playTimer = setTimeout(() => this.advance(), wait);
  }

  private advance() {
    const node = this.session.graph.animationNode;
    if (!this.playing || !node) return this.stop();
    const before = this.session.graph.graphKey;
    this.playhead = nextFrame(this.frame, node.data);
    this.frameShownAt = performance.now();
    // the same picture (keys hold still here) — no render to wait for, App sends nothing
    if (this.session.graph.graphKey === before) this.nextAfterFrame();
  }
}
