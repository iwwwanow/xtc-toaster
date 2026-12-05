<script lang="ts">
  import { SvelteFlowProvider } from "@xyflow/svelte";
  // uiu first (tokens, reset, typography, components), xyflow's base styles over its reset
  import "uiu/owo.css";
  import "uiu/ai-generated.css";
  import "@xyflow/svelte/dist/base.css";
  import "../styles/app.css";
  import { untrack } from "svelte";
  import { Editor } from "../components";
  import type { Session } from "../state";

  // the store is built by composition-root.ts and comes down from the entrypoint as a prop; Editor hands it on to the
  // components xyflow mounts itself as context (editor.context.ts)
  let { session }: { session: Session } = $props();

  // every graph change → new render; reconnect re-sends the current graph; no image → no render. Not during an
  // export (the server would drop it for the render); once it's done the current graph is sent again — a render
  // waiting on the server when the export came was replaced by it
  $effect(() => {
    void session.graphKey;
    if (session.connected && session.imageId !== null && session.exporting === null) untrack(() => session.render());
  });

  // the editor survives a reload — saved once a drag / a typing burst settles, not on every frame; the same moment
  // makes a step of the undo history. A node drag is settled only once let go — a pause on the way is no step
  const SAVE_DELAY_MS = 300;
  $effect(() => {
    if (session.dragging) return;
    session.snapshot(); // the whole toast: any edit anywhere restarts the timer
    const timer = setTimeout(() => session.save(), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  });

  // Ctrl+Z — undo, Ctrl+Shift+Z / Ctrl+Y — redo; by the key's place (event.code), so the Cyrillic layout works too.
  // Inside a field the browser undoes the typing itself
  const isField = (target: EventTarget | null) =>
    target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
  const onkeydown = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || isField(event.target)) return;
    const redo = (event.code === "KeyZ" && event.shiftKey) || (event.code === "KeyY" && !event.shiftKey);
    const undo = event.code === "KeyZ" && !event.shiftKey;
    if (!undo && !redo) return;
    event.preventDefault();
    if (undo) session.undo();
    else session.redo();
  };
</script>

<svelte:window {onkeydown} />

<!-- the provider lets Editor use useSvelteFlow (drop position, delete) outside SvelteFlow's children -->
<SvelteFlowProvider>
		<!-- TODO: pass it from parent; make it component simple layout -->
		<!-- TODO: formatting not worked in nvim -->
		<!-- TODO: remove `in` hotkey for info; make hotkey for todo (or similar) -->
  <Editor {session} />
</SvelteFlowProvider>
