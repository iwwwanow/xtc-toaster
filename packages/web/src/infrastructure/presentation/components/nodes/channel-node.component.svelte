<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { CHANNELS } from "@xtc-toaster/contract";
  import { NODE_LABELS } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";

  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"channel">> = $props();

  const onchange = ({ currentTarget }: Event & { currentTarget: HTMLSelectElement }) =>
    session.setNodeData(id, { channel: currentTarget.value as (typeof CHANNELS)[number] });
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.channel}</h6></legend>
  <!-- a pick, not a range: the change is the release — renders right away like a slider release -->
  <label class="field_ai-generated">
    <span class="field__label_ai-generated">{t("param.channel")}</span>
    <select class="nodrag select_ai-generated input-sm_ai-generated" value={data.channel} disabled={session.locked} {onchange}>
      {#each CHANNELS as channel (channel)}
        <option value={channel}>{channel}</option>
      {/each}
    </select>
  </label>
</fieldset>
