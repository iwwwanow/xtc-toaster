<script lang="ts">
  import { NodeToolbar, Position, useSvelteFlow } from "@xyflow/svelte";
  import type { Node } from "@xyflow/svelte";
  import { untrack } from "svelte";
  import { isFixed } from "web/application";
  import { t } from "../../../localization";
  import type { Session } from "../../state";
  import { errorText } from "../../utils";

  let { session }: { session: Session } = $props();

  // Over the selected nodes (10.11, agreed): `group` — the selection into a new group (inside a group — nested in it,
  // 19.11); one instance selected — `ungroup` and `open` too. Hidden while dragging. A refused `group` says why here
  let selected = $derived(session.selectedNodes);
  let ids = $derived(selected.map(({ id }) => id));
  let instance = $derived(selected.length === 1 && selected[0]!.type === "group" ? selected[0] : undefined);
  let canGroup = $derived(selected.some(({ type }) => !isFixed(type)));

  // the group makes its box from what xyflow measured the selected nodes at — the aggregate holds no sizes
  const { getInternalNode } = useSvelteFlow<Node>();
  const group = () =>
    session.groupSelected(
      ids,
      new Map(
        ids.map((id) => {
          const { width, height } = getInternalNode(id)?.measured ?? {};
          return [id, { width, height }];
        }),
      ),
    );

  // the reason belongs to the selection it was refused for
  $effect(() => {
    void ids.join();
    untrack(() => (session.groupError = null));
  });
</script>

{#if ids.length > 0 && !session.dragging && (canGroup || instance)}
  <NodeToolbar nodeId={ids} isVisible position={Position.Top}>
    <div class="selection-toolbar">
      {#if canGroup}
        <button class="btn_ai-generated btn-sm_ai-generated" title={t("selection.groupTitle")} onclick={group}
          >{t("selection.group")}</button
        >
      {/if}
      {#if instance?.type === "group"}
        {@const { id, data } = instance}
        <button class="btn_ai-generated btn-sm_ai-generated" title={t("selection.ungroupTitle")} onclick={() => session.ungroup(id)}
          >{t("selection.ungroup")}</button
        >
        <button class="btn_ai-generated btn-sm_ai-generated" title={t("selection.openTitle")} onclick={() => session.openView(data.group)}>{t("selection.open")}</button
        >
      {/if}
    </div>
    {#if session.groupError}
      <div class="field__error_ai-generated selection-toolbar__error">{errorText(session.groupError)}</div>
    {/if}
  </NodeToolbar>
{/if}
