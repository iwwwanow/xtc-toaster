import type { Logger } from "server/application";
import { describeError, redact } from "../shared";

type Level = "info" | "warn" | "error" | "debug";

const LEVEL_TAG: Record<Level, string> = {
  info: "INFO",
  warn: "WARN",
  error: "ERROR",
  debug: "DEBUG",
};

const timestamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);

// Every argument is taken as text: an object would print its internals (and its secrets) as a raw dump, and a thrown
// value may keep a URL with a token. `describeError` keeps the name, the message and the code, not the `path`.
const format = (arg: unknown) => (arg instanceof Error ? describeError(arg) : redact(String(arg)));

// The one logger of the process (arch-rel-02). One event per line, errors to stderr, everything else to stdout; tags
// are added with child() — "server", "render", "cleanup". No color: the line ends up in a container journal.
export class ConsoleLoggerAdapter implements Logger {
  constructor(private readonly tag: string = "system") {}

  child(tag: string): Logger {
    return new ConsoleLoggerAdapter(tag);
  }

  info(...args: unknown[]): void {
    this.write("info", args);
  }

  warn(...args: unknown[]): void {
    this.write("warn", args);
  }

  error(...args: unknown[]): void {
    this.write("error", args);
  }

  debug(...args: unknown[]): void {
    this.write("debug", args);
  }

  private write(level: Level, args: unknown[]): void {
    const line = [timestamp(), LEVEL_TAG[level], `[${this.tag}]`, ...args.map(format)].join(" ");
    if (level === "error") {
      console.error(line);
    } else {
      console.log(line);
    }
  }
}
