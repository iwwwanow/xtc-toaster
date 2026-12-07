import type { ClockPort } from "../../application";

export class SystemClockAdapter implements ClockPort {
  now(): number {
    return Date.now();
  }
}