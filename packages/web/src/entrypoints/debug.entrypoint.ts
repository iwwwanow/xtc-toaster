import type { Session } from "web/presentation";

// Debug, dev only (vite.config.ts): `?menu` → the page that lists every test toast and preset (below); the editor
// isn't mounted, nothing to import
export const isDebugMenu = (): boolean =>
  !!import.meta.env.DEBUG_TOASTS_URL && new URLSearchParams(location.search).has("menu");

// Debug, dev only (vite.config.ts): `?toast=<name>` → that QA toast replaces the graph; DEBUG_IMAGE → its picture goes
// through the normal upload right away. The toast comes first — the upload sets the imageId on whatever graph is there
export async function applyDebug(session: Session) {
  if (isDebugMenu()) return;

  const debugToastUrl: string | undefined = import.meta.env.DEBUG_TOAST_URL;
  const debugToast = new URLSearchParams(location.search).get("toast");
  if (debugToastUrl && debugToast) {
    const response = await fetch(`${debugToastUrl}/${encodeURIComponent(debugToast)}`);
    if (response.ok) await session.importToast(new File([await response.blob()], debugToast));
    else session.importError = `debug toast "${debugToast}": ${response.status}`;
  }

  const debugImageUrl: string | null | undefined = import.meta.env.DEBUG_IMAGE_URL;
  if (debugImageUrl) {
    const response = await fetch(debugImageUrl);
    if (response.ok) await session.upload(new File([await response.blob()], "debug-image"));
    else console.error("debug image failed", response.status);
  }

  // what the debug opened with isn't an edit to undo
  if (debugImageUrl || (debugToastUrl && debugToast)) session.restartHistory();
}
