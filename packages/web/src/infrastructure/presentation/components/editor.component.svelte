<script lang="ts">
  import { Background, ControlButton, Controls, SvelteFlow } from "@xyflow/svelte";
  import { untrack } from "svelte";
  import { t } from "../../localization";
  import { useEditor } from "../hooks";
  import { setEditorSession } from "../state";
  import type { Session } from "../state";
  import { LinkEdge } from "./edges";
  import { nodeTypes } from "./nodes";
  import { ActionsPanel, ConnectionPanel, DragZones, GroupPanel, NodeMenu, SelectionToolbar, VersionPanel } from "./panels";

  // the store comes down from the layout as a prop; xyflow mounts nodes and edges itself, so they take it from context
  let { session }: { session: Session } = $props();
  // one session per page; untracked — the context holds this instance, it never swaps
  setEditorSession(untrack(() => session));
  // the editor's behaviour is the hook's; this file is its markup
  const editor = useEditor(untrack(() => session));

  // every link is drawn by LinkEdge — it carries the grab-to-unlink anchor
  const edgeTypes = { default: LinkEdge };
</script>

<!-- xyflow borders its built-in node types (input, output) by class name — ours share the names, the fieldset is the only frame.
     nodes / edges are one-way: xyflow writes to its own copy of the props, every change it makes comes back as an event
     and is written through the store. Its own arrow keys are off (disableKeyboardA11y): the workspace keyboard handler
     takes Arrow* and moves the selection through move-nodes, so the positions reach the repository and undo -->
<div
  style="position: fixed; inset: 0; --xy-node-border: none; --xy-node-border-selected: none"
  role="application"
  bind:this={editor.flowElement}
  ondragover={editor.ondragover}
  ondrop={editor.ondrop}
>
  <SvelteFlow {...editor.flow} {nodeTypes} {edgeTypes}>
    <Background />
    <!-- bottom-right like other node editors (the sister's test) -->
    <Controls position="bottom-right" style="margin-bottom: 24px">
      <ControlButton onclick={() => void editor.arrange()} title={t("editor.arrange")} aria-label={t("editor.arrange")}>
        <!-- three columns of boxes, left to right -->
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <rect x="1" y="6" width="4" height="4" /><rect x="6" y="2" width="4" height="4" />
          <rect x="6" y="10" width="4" height="4" /><rect x="11" y="6" width="4" height="4" />
        </svg>
      </ControlButton>
    </Controls>
    <NodeMenu {session} />
    <ActionsPanel {session} />
    <ConnectionPanel {session} />
    <DragZones visible={editor.zonesShown} over={editor.overZone} bind:zone={editor.zone} />
    <GroupPanel {session} />
    <SelectionToolbar {session} />
    <VersionPanel {session} />
  </SvelteFlow>
</div>
