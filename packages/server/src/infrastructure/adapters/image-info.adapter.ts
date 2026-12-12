import type { ImageInfo, ImageInfoPort } from "server/application";

// The picture's shape through lib's codec: only a png / jpeg passes (canvas would also decode a gif / svg), and a
// file the decoder refuses has no shape. The codec loads on the first picture, not with this module: the
// infrastructure barrel reaches processes that must stay codec-free (the cleanup worker) through a static import.
export class LibImageInfoAdapter implements ImageInfoPort {
  async inspect(bytes: Uint8Array): Promise<ImageInfo | null> {
    const { decodeImage, isPngOrJpeg } = await import("@xtc-toaster/lib/infrastructure");
    if (!isPngOrJpeg(bytes)) return null;
    const size = await decodeImage(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)).catch(() => null);
    return size && { width: size.width, height: size.height };
  }
}
