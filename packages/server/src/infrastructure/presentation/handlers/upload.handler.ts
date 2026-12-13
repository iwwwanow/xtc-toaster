import { UPLOAD_MAX_BYTES } from "@xtc-toaster/contract";
import type { UploadError, UploadResponse } from "@xtc-toaster/contract";
import type { SaveUploadUseCase } from "server/application";

const uploadError = (message: UploadError) => Response.json(message, { status: 400 });

// The file's cap in the unit the user reads it in. The body cap is 10 MiB — "≈ 10 MB" is what the text shows.
const MAX_MEGABYTES = Math.floor(UPLOAD_MAX_BYTES / 1_000_000);

// POST /api/images — multipart, field "file". The body cap is the transport's (an oversized request is refused
// before it is read); the format, the megapixel cap and the writing are the use case's.
export const createUploadHandler =
  (saveUpload: SaveUploadUseCase) =>
  async (req: Request): Promise<Response> => {
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return uploadError({ key: "upload.unsupported_format" });
    if (file.size > UPLOAD_MAX_BYTES) return uploadError({ key: "upload.too_large", params: { megabytes: MAX_MEGABYTES } });

    // the id is made here, in the incoming adapter: application never touches crypto (arch-bnd-03); no extension —
    // the codec detects the format from the content
    const imageId = crypto.randomUUID();
    const result = await saveUpload.execute({ imageId, bytes: new Uint8Array(await file.arrayBuffer()) });
    if (!result.ok) return uploadError(result.error);

    return Response.json({ imageId, width: result.width, height: result.height } satisfies UploadResponse, {
      status: 201,
    });
  };
