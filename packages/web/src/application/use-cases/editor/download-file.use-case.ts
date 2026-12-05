import type { FileDownloadRepository } from "../../repositories";

// The file the user keeps — a render's png, an exported animation's gif / mp4: the bytes and the format, nothing else.
// The name is the project's and belongs to the adapter
export class DownloadFileUseCase {
  constructor(private readonly download: FileDownloadRepository) {}

  execute(blob: Blob, extension: string): void {
    this.download.save(blob, extension);
  }
}
