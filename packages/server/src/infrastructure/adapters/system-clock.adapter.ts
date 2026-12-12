import type { ClockPort } from "server/application";

export class SystemClockAdapter implements ClockPort {
  now(): number {
    return Date.now();
  }
}