<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";

  // node data is not used here — state lives in session
  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let {}: NodeProps<ViewNodeOf<"input">> = $props();

  const onchange = async ({ currentTarget }: Event & { currentTarget: HTMLInputElement }) => {
    const file = currentTarget.files?.[0];
    // a rejected file must not stay shown as chosen
    if (file && !(await session.upload(file))) currentTarget.value = "";
  };
</script>

<Handle type="source" position={Position.Right} />
<fieldset class="frame frame_span-2">
  <legend><h6>{t("node.input")}</h6></legend>
  <input class="nodrag file-input" type="file" accept="image/png,image/jpeg" disabled={session.locked} {onchange} />
  {#if session.uploadError}
    <div class="field__error_ai-generated">{session.uploadError}</div>
  {/if}
</fieldset>
