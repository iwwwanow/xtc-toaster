// the page: compose the editor, mount the app, connect the render socket, then the debug bits (see vite.config.ts)
import { mount } from "svelte";
import { applyDebug, composeApp, isDebugMenu } from "../composition";
import { loadConfig } from "../config";
import App from "./app.entrypoint.svelte";

const config = loadConfig();
const { presentation } = composeApp(config);
const session = presentation.session;
// `?menu` is only the list of test toasts — the editor isn't mounted, so no render socket either
if (!isDebugMenu(config)) {
  session.connect();
  // the caps the server owns (GET /api/config); the editor doesn't wait for them — without an answer it is unlimited
  void session.loadLimits();
}
mount(App, { target: document.getElementById("app")!, props: { session, config } });
await applyDebug(session, config);
