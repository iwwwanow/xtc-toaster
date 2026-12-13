<script lang="ts">
  import { NodeToolbar, Position } from "@xyflow/svelte";
  import { untrack } from "svelte";
  import { t } from "../../../localization";
  import { useSelectionToolbar } from "../../hooks";
  import type { Session } from "../../state";
  import { errorText } from "../../utils";

  let { session }: { session: Session } = $props();

  // the toolbar's behaviour is the hook's; this file is its markup
  const toolbar = useSelectionToolbar(untrack(() => session));
</script>

<!-- Over the selected nodes (10.11, agreed): `group` — the selection into a new group (inside a group — nested in it,
     19.11); one instance selected — `ungroup` and `open` too. Hidden while dragging. A refused `group` says why here -->
{#if toolbar.shown}
  <NodeToolbar nodeId={toolbar.ids} isVisible position={Position.Top}>
    <div class="selection-toolbar">
      {#if toolbar.canGroup}
        <button class="btn_ai-generated btn-sm_ai-generated" title={t("selection.groupTitle")} onclick={toolbar.group}
          >{t("selection.group")}</button
        >
      {/if}
      {#if toolbar.instance?.type === "group"}
        {@const { id, data } = toolbar.instance}
        <button class="btn_ai-generated btn-sm_ai-generated" title={t("selection.ungroupTitle")} onclick={() => toolbar.ungroup(id)}
          >{t("selection.ungroup")}</button
        >
        <button class="btn_ai-generated btn-sm_ai-generated" title={t("selection.openTitle")} onclick={() => toolbar.open(data.group)}>{t("selection.open")}</button
        >
      {/if}
    </div>
    {#if session.groupError}
      <div class="field__error_ai-generated selection-toolbar__error">{errorText(session.groupError)}</div>
    {/if}
  </NodeToolbar>
{/if}
