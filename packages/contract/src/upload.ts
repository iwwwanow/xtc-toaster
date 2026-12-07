import { z } from "zod";
import { ErrorKeySchema, ErrorParamsSchema } from "./error";
import { ImageIdSchema } from "./graph";

// POST /api/images   multipart, field "file"

// 201
export const UploadResponseSchema = z.object({
  imageId: ImageIdSchema,
  width: z.int().positive(),
  height: z.int().positive(),
});
export type UploadResponse = z.infer<typeof UploadResponseSchema>;

// 400 — the same { key, params? } shape as a render-error (arch-txt-02)
export const UploadErrorSchema = z.object({
  key: ErrorKeySchema,
  params: ErrorParamsSchema.optional(),
});
export type UploadError = z.infer<typeof UploadErrorSchema>;
