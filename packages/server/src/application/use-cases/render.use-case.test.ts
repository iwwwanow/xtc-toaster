import { describe, expect, test } from "bun:test";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { GraphEdge, GraphNode } from "@xtc-toaster/contract";
import type { LoadImage } from "../ports";
import { RenderUseCase } from "./render.use-case";

const IMAGE_ID = "3f6c1a52-8e0b-4c1d-9a7e-2b5f4d6e8a90";

const input = (imageId: string | null = IMAGE_ID): GraphNode => ({ id: "in", type: "input", data: { imageId } });
const colorNoise: GraphNode = { id: "nz", type: "colorNoise", data: { deviationCoefficient: 0.5 } };
const output: GraphNode = { id: "out", type: "output", data: {} };

const edge = (source: string, target: string): GraphEdge => ({ id: `${source}-${target}`, source, target });
const graph = (nodes: GraphNode[], edges: GraphEdge[]) => ({ version: TOAST_GRAPH_VERSION, nodes, edges });

const setup = ({ found = true, imageId = IMAGE_ID as string | null, maxLayers = 4 } = {}) => {
  const applied: string[] = [];
  const loaded: string[] = [];
  const loadImage: LoadImage = async (id) => {
    loaded.push(id);
    return found ? { data: new Uint8ClampedArray([1, 2, 3, 255]), width: 1, height: 1 } : null;
  };
  const useCase = new RenderUseCase({
    renderer: {
      apply: (node, pixels) => {
        applied.push(node.id);
        return pixels;
      },
      compose: (rows) => new Uint8ClampedArray(rows[0]?.data.length ?? 0),
    },
    loadImage,
    maxLayers,
  });
  return { useCase, applied, loaded };
};

const caught = async (run: () => Promise<unknown>) => {
  try {
    await run();
    return null;
  } catch (error) {
    return error;
  }
};

describe("RenderUseCase: the checks", () => {
  test("a graph the contract refuses fails before any pixel work", async () => {
    const { useCase, applied, loaded } = setup();
    const error = await caught(() =>
      useCase.execute(graph([input(), output, { ...output, id: "out2" }], [edge("in", "out")])),
    );
    expect(error).toMatchObject({ key: "error.one_input_output" });
    expect([...loaded, ...applied]).toEqual([]);
  });

  test("the picture missing on the input → no_image, the port is not asked", async () => {
    const { useCase, loaded } = setup();
    const error = await caught(() => useCase.execute(graph([input(null), output], [edge("in", "out")])));
    expect(error).toMatchObject({ key: "error.no_image", nodeId: "in" });
    expect(loaded).toEqual([]);
  });

  test("the port has no such picture → image_not_found on the input", async () => {
    const { useCase } = setup({ found: false });
    const error = await caught(() => useCase.execute(graph([input(), output], [edge("in", "out")])));
    expect(error).toMatchObject({ key: "error.image_not_found", nodeId: "in" });
  });

  test("the walk is planned before the picture is loaded", async () => {
    const { useCase, loaded } = setup();
    const error = await caught(() => useCase.execute(graph([input(), colorNoise, output], [edge("in", "nz")])));
    expect(error).toMatchObject({ key: "error.no_path", nodeId: "out" });
    expect(loaded).toEqual([]);
  });

  test("the layer cap is the use case's", async () => {
    const rows = (count: number) => {
      const cmp: GraphNode = {
        id: "cmp",
        type: "layers",
        data: { layers: Array.from({ length: count }, (_, id) => ({ id: `r${id}`, blendMode: "normal" as const })) },
      };
      const links: GraphEdge[] = [
        { id: "cmp-out", source: "cmp", target: "out" },
        ...Array.from({ length: count }, (_, id) => ({ id: `in-r${id}`, source: "in", target: "cmp", targetHandle: `r${id}` })),
      ];
      return { cmp, links };
    };
    const over = rows(3);
    const error = await caught(() => setup({ maxLayers: 2 }).useCase.execute(graph([input(), over.cmp, output], over.links)));
    expect(error).toMatchObject({ key: "error.layer_limit", nodeId: "cmp" });
  });
});

describe("RenderUseCase: a render", () => {
  test("asks the port for the input's imageId and returns the pixels", async () => {
    const { useCase, loaded } = setup();
    const result = await useCase.execute(graph([input(), output], [edge("in", "out")]));
    expect(loaded).toEqual([IMAGE_ID]);
    expect(result).toMatchObject({ width: 1, height: 1 });
    expect(result.data).toBeInstanceOf(Uint8ClampedArray);
  });

  test("every filter on the way is applied, off the way — not", async () => {
    const { useCase, applied } = setup();
    await useCase.execute(graph([input(), colorNoise, output], [edge("in", "nz"), edge("nz", "out")]));
    expect(applied).toEqual(["nz"]);
  });
});
