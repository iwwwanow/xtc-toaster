// the page: compose the editor, mount the app, connect the render socket, then the debug bits (see vite.config.ts)
import { mount } from "svelte";
import { composeApp } from "../composition";
import { applyDebug, isDebugMenu } from "./debug.entrypoint";
import App from "./app.entrypoint.svelte";

const { presentation } = composeApp();
const session = presentation.session;
// `?menu` is only the list of test toasts — the editor isn't mounted, so no render socket either
if (!isDebugMenu()) session.connect();
mount(App, { target: document.getElementById("app")!, props: { session } });
await applyDebug(session);
