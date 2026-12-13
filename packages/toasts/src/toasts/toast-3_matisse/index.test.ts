import { describe, expect, test } from "bun:test";
import { parseToastGraph } from "@xtc-toaster/contract";
import json from "./toast.json";
import { toast3matisse } from "./index";

describe("toast-3_matisse", () => {
  test("the schema accepts toast.json", () => {
    expect(() => parseToastGraph(json)).not.toThrow();
  });

  test("is a preset without a picture", () => {
    const input = toast3matisse.nodes.find((node) => node.type === "input");
    expect(input?.data).toEqual({ imageId: null });
  });

  test("draws six layers from five group instances over two groups", () => {
    const layers = toast3matisse.nodes.find((node) => node.type === "layers");
    expect(layers?.data.layers?.length).toBe(6);
    expect(toast3matisse.nodes.filter((node) => node.type === "group").length).toBe(5);
    expect(toast3matisse.groups?.length).toBe(2);
  });

  test("exports a gif of 8 frames starting at frame 36", () => {
    const anim = toast3matisse.nodes.find((node) => node.type === "animation");
    expect(anim?.data).toMatchObject({ fps: 24, start: 36, frames: 8 });
    expect(toast3matisse.export).toEqual({ format: "gif" });
  });
});
