// The file the user keeps: a render's png, an exported animation, an exported toast. A use case says which bytes and
// which format; the name (the project's, xtc-toaster_<YYYYMMDD-HHmmss>.<ext>) and how the browser is handed the file are
// the adapter's.
export interface FileDownloadRepository {
  save(blob: Blob, extension: string): void;
}
