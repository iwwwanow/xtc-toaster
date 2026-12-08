import { describe, expect, test } from "bun:test";
import { deadline } from "./deadline.util";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("deadline", () => {
  test("fires once the silence outlasts the limit", async () => {
    let expired = 0;
    deadline(10, () => expired++).arm();

    await wait(40);
    expect(expired).toBe(1);
  });

  test("a sign of life pushes it back", async () => {
    let expired = 0;
    const sent = deadline(20, () => expired++);

    sent.arm();
    await wait(10);
    sent.arm(); // a progress message — the job is alive
    await wait(10);
    expect(expired).toBe(0);

    await wait(20);
    expect(expired).toBe(1);
  });

  test("the answer disarms it", async () => {
    let expired = 0;
    const sent = deadline(10, () => expired++);

    sent.arm();
    sent.disarm();

    await wait(40);
    expect(expired).toBe(0);
  });

  test("re-arming replaces the running deadline — it fires once, not twice", async () => {
    let expired = 0;
    const sent = deadline(20, () => expired++);

    sent.arm();
    sent.arm();

    await wait(50);
    expect(expired).toBe(1);
  });
});