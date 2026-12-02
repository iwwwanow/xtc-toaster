import { describe, expect, test } from "bun:test";
import { CreateInstanceUseCase } from "./create-instance.use-case";

const createInstance = new CreateInstanceUseCase();

describe("createInstance", () => {
  test("an instance at a position — no own param values", () => {
    expect(createInstance.execute("g", { x: 1, y: 2 }, "i")).toEqual({
      id: "i",
      type: "group",
      position: { x: 1, y: 2 },
      data: { group: "g" },
    });
  });
});
