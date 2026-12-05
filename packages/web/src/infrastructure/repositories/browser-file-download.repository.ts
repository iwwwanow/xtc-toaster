import type { FileDownloadRepository } from "../../application";

const pad = (value: number) => String(value).padStart(2, "0");

// project-wide output naming: xtc-toaster_<YYYYMMDD-HHmmss>.<ext>, local time — the same prefix whatever toast is open
const PREFIX = "xtc-toaster";

export const outputFileName = (ext: string, date = new Date()) => {
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${PREFIX}_${day}-${time}.${ext}`;
};

// The file the user keeps: an object url on a hidden anchor — the browser saves the bytes under the project's name
export class BrowserFileDownloadRepository implements FileDownloadRepository {
  save(blob: Blob, extension: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = outputFileName(extension);
    link.click();
    URL.revokeObjectURL(url);
  }
}
