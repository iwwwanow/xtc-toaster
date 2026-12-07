import type { IdPort } from "../../application";

// The browser's own generator: a v4 uuid.
export class CryptoIdAdapter implements IdPort {
  generate(): string {
    return crypto.randomUUID();
  }
}
