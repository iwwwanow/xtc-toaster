import { describe, expect, test } from "bun:test";
import type { FileDownloadRepository } from "../../../application";
import { DownloadFileUseCase } from "./download-file.use-case";

const download = () => {
  const saved: { blob: Blob; extension: string }[] = [];
  const repository: FileDownloadRepository = {
    save(blob, extension) {
      saved.push({ blob, extension });
    },
  };
  return { repository, saved };
};

describe("downloadFile", () => {
  test("the bytes go to the port under their format", () => {
    const { repository, saved } = download();
    const blob = new Blob(["png"], { type: "image/png" });
    new DownloadFileUseCase(repository).execute(blob, "png");
    expect(saved).toEqual([{ blob, extension: "png" }]);
  });

  test("the format is the caller's — an exported animation keeps its own", () => {
    const { repository, saved } = download();
    new DownloadFileUseCase(repository).execute(new Blob(["gif"]), "gif");
    expect(saved.map(({ extension }) => extension)).toEqual(["gif"]);
  });
});
