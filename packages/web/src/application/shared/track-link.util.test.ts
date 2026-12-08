import { describe, expect, test } from "bun:test";
import { trackLink } from "./track-link.util";

const edges = [
  {
    id: "e",
    source: "m",
    sourceHandle: "x",
    target: "a",
    targetHandle: "track-1",
  },
];

describe("trackLink", () => {
  test("the link into the animation node that drives the track", () => {
    expect(trackLink(edges, "a", "track-1")).toMatchObject({ id: "e" });
  });

  test("a track nothing drives, a link into another node — none", () => {
    expect(trackLink(edges, "a", "track-2")).toBeUndefined();
    expect(trackLink(edges, "b", "track-1")).toBeUndefined();
  });
});
