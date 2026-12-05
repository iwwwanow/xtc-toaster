import type { ServerMessage, ToastGraph } from "@xtc-toaster/contract";

// The server that draws. One connection, kept open by the adapter: a dropped one is re-opened by itself, and both
// states come through the handlers — the store shows them and re-sends what went stale.
export type RenderSocketHandlers = {
  /** the connection is up; a request may be sent — also after a reconnect */
  open(): void;
  /** the connection dropped; the adapter reconnects by itself */
  close(): void;
  /** one message, as the contract defines it; telling a stale answer from the last one is the caller's */
  message(message: ServerMessage): void;
};

// Every request carries an id that its answer comes back under. The ids grow with every request — a render and an
// export alike — so the adapter hands one back with each send and the caller keeps the last one it asked for.
export interface RenderSocketRepository {
  /** opens the connection and reports it through the handlers */
  connect(handlers: RenderSocketHandlers): void;
  /** one frame of the toast as it is drawn; returns the id its answer will carry */
  render(graph: ToastGraph): number;
  /** the animation of one cycle, rendered frame by frame on the server; returns the id of its progress and result */
  renderAnimation(graph: ToastGraph): number;
}
