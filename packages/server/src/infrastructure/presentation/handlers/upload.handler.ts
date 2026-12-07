import {
  UPLOAD_MAX_BYTES,
  UPLOAD_MAX_MEGAPIXELS,
  type UploadError,
  type UploadResponse,
} from "@xtc-toaster/contract";
import { decodeImage, isPngOrJpeg } from "@xtc-toaster/lib";
import { saveUpload } from "../../repositories";

const uploadError = (message: UploadError) => Response.json(message, { status: 400 });

// POST /api/images — multipart, field "file"
export const handleUpload = async (req: Request, uploadsDir: string, maxTotalBytes: number): Promise<Response> => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return uploadError({ key: "upload.unsupported_format" });
  if (file.size > UPLOAD_MAX_BYTES) return uploadError({ key: "upload.too_large", params: { megapixels: UPLOAD_MAX_MEGAPIXELS * 0.5 } });

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!isPngOrJpeg(bytes)) return uploadError({ key: "upload.unsupported_format" });

  const dimensions = await decodeImage(bytes).catch(() => null);
  if (!dimensions) return uploadError({ key: "upload.unsupported_format" });
  const { width, height } = dimensions;
  if (width * height > UPLOAD_MAX_MEGAPIXELS * 1_000_000) return uploadError({ key: "upload.too_large", params: { megapixels: UPLOAD_MAX_MEGAPIXELS * 0.5 } });

  // no extension — canvas detects the format from the content
  const imageId = crypto.randomUUID();
  await saveUpload(uploadsDir, imageId, bytes, maxTotalBytes);

  return Response.json({ imageId, width, height } satisfies UploadResponse, { status: 201 });
};