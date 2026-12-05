// the png of a `rendered` message as the browser's blob: the output node shows it through an object url, the download
// saves the same bytes. Decoding is presentation's — the wire keeps the picture base64
export const base64ToBlob = (base64: string, type: string) =>
  new Blob([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], {
    type,
  });
