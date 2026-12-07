import { describe, expect, test } from "bun:test";
import { CreateInstanceUseCase } from "./create-instance.use-case";

const ids = () => {
  let n = 0;
  return { generate: () => `i${++n}` };
};

describe("createInstance", () => {
  test("an instance at a position — no own param values", () => {
    expect(
      new CreateInstanceUseCase(ids()).execute("g", { x: 1, y: 2 }, "i"),
    ).toEqual({
      id: "i",
      type: "group",
      position: { x: 1, y: 2 },
      data: { group: "g" },
    });
  });

  test("no id given — the port's", () => {
    expect(
      new CreateInstanceUseCase(ids()).execute("g", { x: 0, y: 0 }).id,
    ).toBe("i1");
  });
});
