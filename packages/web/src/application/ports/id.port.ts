// A fresh id, injected: a use case never reaches for the platform's generator itself (arch-bnd-03).
export interface IdPort {
  /** an id no node, group or link of the toast has yet */
  generate(): string;
}
