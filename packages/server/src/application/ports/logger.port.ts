// What a layer may do with the log (arch-rel-02): the levels and a way to tag a subsystem. Where a line goes
// (stdout, a file, a collector) and how secrets are masked is the implementation's business —
// infrastructure/adapters/console-logger.adapter.ts. A use case never imports this port: whoever runs it passes a
// logger in (`execute(job, log)`), so the application layer stays unaware of the channel.
export interface Logger {
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
  debug(...args: unknown[]): void;
  /** A logger tagged with a subsystem or a worker: "render", "cleanup". */
  child(tag: string): Logger;
}
