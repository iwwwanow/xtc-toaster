// The current time, injected: a use case never reads the platform's clock itself (arch-bnd-03).
export interface ClockPort {
  /** now, in milliseconds since the epoch */
  now(): number;
}