import { describe, expect, test } from "bun:test";
import type { AnimationsRepository } from "../repositories";
import { FindAnimationUseCase } from "./find-animation.use-case";

const animations = (found: Awaited<ReturnType<AnimationsRepository["find"]>>) => {
  const asked: string[] = [];
  const repository: AnimationsRepository = {
    createJob: async () => {
      throw new Error("must not create");
    },
    framePath: (dir, index) => `${dir}/${index}.png`,
    removeFrames: async () => {},
    removeFile: async () => {},
    find: async (name) => {
      asked.push(name);
      return found;
    },
    listLeftovers: async () => [],
  };
  return { repository, asked };
};

describe("find-animation", () => {
  test("a rendered clip comes back as the repository gives it", async () => {
    const clip = { body: new Uint8Array([1]), contentType: "image/gif" };
    const fake = animations(clip);
    expect(await new FindAnimationUseCase(fake.repository).execute("a.gif")).toBe(clip);
    expect(fake.asked).toEqual(["a.gif"]);
  });

  test("a name the server never made — nothing", async () => {
    const fake = animations(null);
    expect(await new FindAnimationUseCase(fake.repository).execute("../x.gif")).toBeNull();
  });
});