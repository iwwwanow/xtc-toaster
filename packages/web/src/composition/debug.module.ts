// Debug, dev only (vite.config.ts): the page that lists the test toasts (`?menu`), a test toast replacing the graph
// (`?toast=<name>`) and the picture the page uploads on open (DEBUG_IMAGE). Importing this module does nothing — the
// entrypoint calls it (arch-bnd-08).
import type { Session } from "web/infrastructure";
import type { AppConfig } from "../config";

// `?menu` → the page that lists every test toast and preset (below); the editor isn't mounted, nothing to import
export const isDebugMenu = (config: AppConfig): boolean =>
  !!config.debugToastsUrl && new URLSearchParams(location.search).has("menu");

// `?toast=<name>` → that QA toast replaces the graph; DEBUG_IMAGE → its picture goes through the normal upload right
// away. The toast comes first — the upload sets the imageId on whatever graph is there
export async function applyDebug(session: Session, config: AppConfig) {
  if (isDebugMenu(config)) return;

  const debugToastUrl = config.debugToastUrl;
  const debugToast = new URLSearchParams(location.search).get("toast");
  if (debugToastUrl && debugToast) {
    const response = await fetch(`${debugToastUrl}/${encodeURIComponent(debugToast)}`);
    if (response.ok) await session.importToast(new File([await response.blob()], debugToast));
    else session.importError = `debug toast "${debugToast}": ${response.status}`;
  }

  const debugImageUrl = config.debugImageUrl;
  if (debugImageUrl) {
    const response = await fetch(debugImageUrl);
    if (response.ok) await session.upload(new File([await response.blob()], "debug-image"));
    else console.error("debug image failed", response.status);
  }

  // what the debug opened with isn't an edit to undo
  if (debugImageUrl || (debugToastUrl && debugToast)) session.restartHistory();
}
