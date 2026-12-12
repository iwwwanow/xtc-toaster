import { describe, expect, test } from "bun:test";
import { toast2signac } from "@xtc-toaster/toasts";
import { TOAST_GRAPH_VERSION } from "@xtc-toaster/contract";
import type { ToastGraph } from "@xtc-toaster/contract";
import { FlowMapper } from "web/application";
import { fromSaved, LocalStoragePersistRepository, STORAGE_KEY, toSaved } from "./local-storage-persist.repository";

const IMAGE_ID = crypto.randomUUID();

const withImage = () => {
  const { nodes, edges } = FlowMapper.toFlow(toast2signac);
  return {
    nodes: nodes.map((node) =>
      node.type === "input" ? { ...node, data: { imageId: IMAGE_ID } } : node,
    ),
    edges,
  };
};

describe("toSaved / fromSaved", () => {
  test("round trip keeps the graph, the picture and the positions", () => {
    const { nodes, edges } = withImage();
    const moved = nodes.map((node) =>
      node.id === "nz" ? { ...node, position: { x: 12, y: -34 } } : node,
    );
    const restored = fromSaved(toSaved(moved, edges));
    expect(restored).not.toBeNull();
    expect(restored!.edges).toEqual(edges);
    expect(restored!.nodes.find(({ id }) => id === "nz")?.position).toEqual({
      x: 12,
      y: -34,
    });
    expect(restored!.nodes.find(({ type }) => type === "input")?.data).toEqual({
      imageId: IMAGE_ID,
    });
  });

  test("the export settings survive a reload", () => {
    const { nodes, edges } = withImage();
    const settings = { format: "mp4" as const, loop: { reps: 2 } };
    expect(fromSaved(toSaved(nodes, edges, settings))?.export).toEqual(
      settings,
    );
    expect(fromSaved(toSaved(nodes, edges, {}))).not.toHaveProperty("export");
  });

  test("a node without a saved position gets the auto layout", () => {
    const { nodes, edges } = withImage();
    const saved = JSON.parse(toSaved(nodes, edges));
    delete saved.positions.nz;
    const restored = fromSaved(JSON.stringify(saved));
    expect(restored!.nodes.find(({ id }) => id === "nz")?.position).toEqual(
      nodes.find(({ id }) => id === "nz")!.position,
    );
  });

  test("nothing saved or anything broken → null (the default graph)", () => {
    expect(fromSaved(null)).toBeNull();
    expect(fromSaved("")).toBeNull();
    expect(fromSaved("not json")).toBeNull();
    expect(fromSaved(JSON.stringify({ positions: {} }))).toBeNull();
    expect(
      fromSaved(
        JSON.stringify({
          graph: { version: 1, nodes: [], edges: [] },
          positions: {},
        }),
      ),
    ).toBeNull();
  });
});

// in → instance → out, the instance's exposed row driving a value; inside: group input → blur → group output
const groupedToast = (): ToastGraph => ({
  version: TOAST_GRAPH_VERSION,
  nodes: [
    { id: "in", type: "input", data: { imageId: null } },
    { id: "inst", type: "group", data: { group: "g" } },
    { id: "out", type: "output", data: {} },
    { id: "v", type: "value", data: { value: 7 } },
  ],
  edges: [
    { id: "1", source: "in", target: "inst" },
    { id: "2", source: "inst", target: "out" },
    { id: "3", source: "inst", sourceHandle: "row-1", target: "v" },
  ],
  groups: [
    {
      id: "g",
      name: "group 1",
      nodes: [
        {
          id: "gi",
          type: "groupInput",
          data: { rows: [{ id: "row-1" }] },
        },
        { id: "bl", type: "blur", data: { radius: 4 } },
        { id: "go", type: "groupOutput", data: {} },
      ],
      edges: [
        { id: "a", source: "gi", target: "bl" },
        { id: "b", source: "bl", target: "go" },
        {
          id: "c",
          source: "bl",
          sourceHandle: "radius",
          target: "gi",
          targetHandle: "row-1",
        },
      ],
    },
  ],
});

describe("saved with groups", () => {
  test("the groups and where their nodes stand survive a reload", () => {
    const flow = FlowMapper.toFlow(groupedToast());
    const groups = flow.groups!.map((group) => ({
      ...group,
      nodes: group.nodes.map((node) =>
        node.id === "bl" ? { ...node, position: { x: 123, y: 456 } } : node,
      ),
    }));
    const restored = fromSaved(toSaved(flow.nodes, flow.edges, undefined, groups))!;
    expect(restored.groups?.map(({ id, name }) => [id, name])).toEqual([
      ["g", "group 1"],
    ]);
    expect(
      restored.groups?.[0]?.nodes.find(({ id }) => id === "bl")?.position,
    ).toEqual({ x: 123, y: 456 });
    expect(
      FlowMapper.toGraph(restored.nodes, restored.edges, undefined, restored.groups),
    ).toEqual(FlowMapper.toGraph(flow.nodes, flow.edges, undefined, groups));
  });
});

// localStorage without a browser: a map under the same two methods
const storage = () => {
  const saved = new Map<string, string>();
  return {
    saved,
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
};

describe("LocalStoragePersistRepository", () => {
  test("the whole toast is written under the editor key and opens back the same", () => {
    const fake = storage();
    const repository = new LocalStoragePersistRepository(fake);
    const { nodes, edges } = withImage();
    repository.save({ nodes, edges, groups: [], export: { format: "mp4" } });
    expect(fake.saved.has(STORAGE_KEY)).toBe(true);
    const loaded = repository.load()!;
    expect(loaded.edges).toEqual(edges);
    expect(loaded.export).toEqual({ format: "mp4" });
    expect(loaded.nodes.find(({ type }) => type === "input")?.data).toEqual({
      imageId: IMAGE_ID,
    });
  });

  test("nothing saved or a save it can't open → null (the default toast)", () => {
    expect(new LocalStoragePersistRepository(storage()).load()).toBeNull();
    const fake = storage();
    fake.setItem(STORAGE_KEY, "not json");
    expect(new LocalStoragePersistRepository(fake).load()).toBeNull();
  });

  test("no storage — the editor still works, it just doesn't remember", () => {
    const denied = () => {
      throw new Error("denied");
    };
    const repository = new LocalStoragePersistRepository({
      getItem: denied,
      setItem: denied,
    });
    expect(repository.load()).toBeNull();
    expect(() =>
      repository.save({ nodes: [], edges: [], groups: [], export: {} }),
    ).not.toThrow();
  });
});
