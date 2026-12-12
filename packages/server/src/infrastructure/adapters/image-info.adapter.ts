import { decodeImage, isPngOrJpeg } from "@xtc-toaster/lib/infrastructure";
import type { ImageInfo, ImageInfoPort } from "server/application";

// The picture's shape through lib's codec: only a png / jpeg passes (canvas would also decode a gif / svg), and a
// file the decoder refuses has no shape.
export class LibImageInfoAdapter implements ImageInfoPort {
  async inspect(bytes: Uint8Array): Promise<ImageInfo | null> {
    if (!isPngOrJpeg(bytes)) return null;
    const size = await decodeImage(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)).catch(() => null);
    return size && { width: size.width, height: size.height };
  }
}