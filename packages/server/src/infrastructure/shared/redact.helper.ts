// Redaction happens where text is written, not where it is produced (arch-rel-02): the console logger masks every
// line it prints. `application` never imports this module and knows nothing about secrets.
//
// Two kinds of rules, both registered at boot before the first line is written:
// - exact secrets — masked wherever they appear;
// - patterns of secret shapes — transport knowledge, registered by whoever owns the shape.
//
// No secret is registered yet: the server holds no token. The registry is here so a future one (a delivery hook, an
// external API key) has a single channel, and so nothing logs a raw object meanwhile.

const secrets = new Set<string>();

type Replacement = string | ((match: string, ...groups: string[]) => string);

const patterns: Array<{ pattern: RegExp; replacement: Replacement }> = [];

/** Register an exact secret to be masked wherever it appears. Too short a value would mask ordinary text. */
export function registerSecret(secret: string): void {
  if (secret.length >= 8) secrets.add(secret);
}

/** Register a shape of secret; `replacement` may keep a harmless prefix for debugging. */
export function registerPattern(pattern: RegExp, replacement: Replacement = "[REDACTED]"): void {
  patterns.push({ pattern, replacement });
}

const escapeForRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function redact(text: string): string {
  let out = text;
  for (const { pattern, replacement } of patterns) {
    out = typeof replacement === "string" ? out.replace(pattern, replacement) : out.replace(pattern, replacement);
  }
  for (const secret of secrets) {
    out = out.replace(new RegExp(escapeForRegExp(secret), "g"), "[REDACTED]");
  }
  return out;
}

// One-line description of a thrown value. Bun's network errors have no stack and an unhelpful message, so the `code`
// (ECONNRESET, ConnectionRefused, …) is appended — it is what actually identifies the failure. The `path` field is
// left out on purpose: it may carry a whole request URL, credentials included.
export function describeError(value: unknown): string {
  if (!(value instanceof Error)) return redact(String(value));
  const code = (value as { code?: unknown }).code;
  const suffix = typeof code === "string" || typeof code === "number" ? ` (code=${code})` : "";
  return redact(`${value.name}: ${value.message}${suffix}`);
}
