// the page: compose the editor, mount the app, connect the render socket, then the debug bits (see vite.config.ts)
import { mount } from "svelte";
import { composeSession } from "../composition-root";
import { applyDebug } from "./debug.entrypoint";
import App from "./app.entrypoint.svelte";

const session = composeSession();
session.connect();
mount(App, { target: document.getElementById("app")!, props: { session } });
await applyDebug(session);
