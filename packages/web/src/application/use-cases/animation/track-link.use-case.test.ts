import { describe, expect, test } from "bun:test";
import { TrackLinkUseCase } from "./track-link.use-case";

const trackLink = new TrackLinkUseCase();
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
    expect(trackLink.execute(edges, "a", "track-1")).toMatchObject({ id: "e" });
  });

  test("a track nothing drives, a link into another node — none", () => {
    expect(trackLink.execute(edges, "a", "track-2")).toBeUndefined();
    expect(trackLink.execute(edges, "b", "track-1")).toBeUndefined();
  });
});
