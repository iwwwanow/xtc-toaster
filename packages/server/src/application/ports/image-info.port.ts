// A picture's shape, read from the bytes before they are stored. The format is a rule of this port: only a
// png / jpeg the codec decodes has a shape at all.
export type ImageInfo = { width: number; height: number };

export interface ImageInfoPort {
  /** null — not a png / jpeg, or the codec can't decode it */
  inspect(bytes: Uint8Array): Promise<ImageInfo | null>;
}