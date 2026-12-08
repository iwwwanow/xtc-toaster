import { describe, expect, test } from "bun:test";
import type { FlowRoot } from "../../entities";
import type { FileDownloadPort } from "../../ports";
import type { EditorRepository } from "../../repositories";
import { ExportToastUseCase } from "./export-toast.use-case";

const flow = (): FlowRoot => ({
  nodes: [
    {
      id: "in",
      type: "input",
      position: { x: 0, y: 0 },
      data: { imageId: "3f2a1c4e-0000-4000-8000-000000000001" },
    },
    { id: "out", type: "output", position: { x: 2, y: 0 }, data: {} },
  ],
  edges: [{ id: "in-out", source: "in", target: "out" }],
  groups: [],
  export: { format: "mp4", loop: { reps: 2 } },
});

const editor = (initial: FlowRoot): EditorRepository => ({
  get flow() {
    return initial;
  },
  write() {},
  get export() {
    return initial.export ?? {};
  },
  writeExport() {},
});

const download = () => {
  const saved: { blob: Blob; extension: string }[] = [];
  const repository: FileDownloadPort = {
    save(blob, extension) {
      saved.push({ blob, extension });
    },
  };
  return { repository, saved };
};

const fileOf = async ({ blob }: { blob: Blob }) => JSON.parse(await blob.text());

describe("exportToast", () => {
  test("the toast file goes out as json", async () => {
    const { repository, saved } = download();
    new ExportToastUseCase(editor(flow()), repository).execute();
    expect(saved).toHaveLength(1);
    expect(saved[0].extension).toBe("json");
    expect(saved[0].blob.type).toContain("application/json");
  });

  test("the picture stays out of the file — a toast is a preset", async () => {
    const { repository, saved } = download();
    new ExportToastUseCase(editor(flow()), repository).execute();
    const file = await fileOf(saved[0]);
    expect(file.nodes.find(({ type }: { type: string }) => type === "input").data).toEqual({
      imageId: null,
    });
    expect(file.nodes.find(({ type }: { type: string }) => type === "output")).toBeDefined();
  });

  test("the export settings are the toast's — written with the graph", async () => {
    const { repository, saved } = download();
    new ExportToastUseCase(editor(flow()), repository).execute();
    expect((await fileOf(saved[0])).export).toEqual({ format: "mp4", loop: { reps: 2 } });
  });
});
