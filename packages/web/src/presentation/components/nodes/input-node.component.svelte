<script lang="ts">
  import { Handle, Position, type NodeProps } from "@xyflow/svelte";
  import type { FlowNodeOf } from "../../../application";
  import { session } from "../../state/editor.store.svelte";

  // node data is not used here — state lives in session
  let {}: NodeProps<FlowNodeOf<"input">> = $props();

  const onchange = async ({ currentTarget }: Event & { currentTarget: HTMLInputElement }) => {
    const file = currentTarget.files?.[0];
    // a rejected file must not stay shown as chosen
    if (file && !(await session.upload(file))) currentTarget.value = "";
  };
</script>

<Handle type="source" position={Position.Right} />
<fieldset class="frame frame_span-2">
  <legend><h6>input</h6></legend>
  <input class="nodrag file-input" type="file" accept="image/png,image/jpeg" disabled={session.locked} {onchange} />
  {#if session.uploadError}
    <div class="field__error_ai-generated">{session.uploadError}</div>
  {/if}
</fieldset>
