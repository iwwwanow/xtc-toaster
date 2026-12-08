import { describe, expect, test } from "bun:test";
import type { FlowRoot } from "../../entities";
import type { ImageUploadPort } from "../../ports";
import type { EditorRepository } from "../../repositories";
import { UploadImageUseCase } from "./upload-image.use-case";

const flow = (): FlowRoot => ({
  nodes: [
    {
      id: "in",
      type: "input",
      position: { x: 0, y: 0 },
      data: { imageId: null },
    },
    { id: "out", type: "output", position: { x: 2, y: 0 }, data: {} },
  ],
  edges: [],
  groups: [],
  export: {},
});

const editor = (initial: FlowRoot) => {
  let current = initial;
  const repository: EditorRepository = {
    get flow() {
      return current;
    },
    write(next) {
      current = next;
    },
    get export() {
      return current.export ?? {};
    },
    writeExport(settings) {
      current = { ...current, export: settings };
    },
  };
  return repository;
};

const upload = (imageId: string) => {
  const files: File[] = [];
  const repository: ImageUploadPort = {
    async upload(file) {
      files.push(file);
      return imageId;
    },
  };
  return { repository, files };
};

const imageIdOf = (repository: EditorRepository) =>
  repository.flow.nodes.find(({ type }) => type === "input")?.data;

describe("uploadImage", () => {
  test("the id the server answers with goes into the root's input node", async () => {
    const repository = editor(flow());
    const { repository: port, files } = upload("pic-1");
    const file = new File(["png"], "poppies.png");
    await new UploadImageUseCase(repository, port).execute(file);

    const input = repository.flow.nodes.find(({ id }) => id === "in");
    expect(input?.data).toEqual({ imageId: "pic-1" });
    expect(files).toEqual([file]);
  });

  test("nothing else of the toast changes — the nodes keep their places and the output its data", async () => {
    const repository = editor(flow());
    const { repository: port } = upload("pic-2");
    const before = repository.flow;
    await new UploadImageUseCase(repository, port).execute(new File([], "a.png"));

    expect(repository.flow.nodes.map(({ id, type, position }) => ({ id, type, position }))).toEqual(
      before.nodes.map(({ id, type, position }) => ({ id, type, position })),
    );
    expect(imageIdOf(repository)).toEqual({ imageId: "pic-2" });
  });

  test("a refused upload throws and writes nothing — the store shows the reason", async () => {
    const repository = editor(flow());
    const before = repository.flow;
    const port: ImageUploadPort = {
      async upload() {
        throw new Error("upload.too_large");
      },
    };
    await expect(
      new UploadImageUseCase(repository, port).execute(new File([], "big.png")),
    ).rejects.toThrow("upload.too_large");
    expect(repository.flow).toBe(before);
  });

  test("no input node in the toast — nothing to write", async () => {
    const repository = editor({ ...flow(), nodes: [] });
    const { repository: port, files } = upload("pic-3");
    await new UploadImageUseCase(repository, port).execute(new File([], "a.png"));
    expect(repository.flow.nodes).toEqual([]);
    expect(files).toHaveLength(1);
  });
});
