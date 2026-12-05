// The picture a toast is made of: the server keeps it and answers with the id the root's input node holds. The formats,
// the size limits and the storage are the adapter's and the server's; a refused upload throws with the server's reason
// — the caption the ui shows for it is presentation's.
export interface ImageUploadRepository {
  /** the id the server kept the picture under */
  upload(file: File): Promise<string>;
}
