<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { nodeLabel } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";
  import { errorText } from "../../utils";

  // node data is not used here — state lives in session
  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let {}: NodeProps<ViewNodeOf<"output">> = $props();

  // the node the error points at, by its label (an instance — its group's name) — a broken link is easier to find
  let errorNode = $derived.by(() => {
    const node = session.nodes.find(({ id }) => id === session.renderError?.nodeId);
    return node && nodeLabel(node, session.groups);
  });
</script>

<Handle type="target" position={Position.Left} />
<fieldset class="frame frame_span-2">
  <legend><h6>{t("node.output")}</h6></legend>
  {#if session.imageId === null}
    <div class="field__hint_ai-generated">{t("output.uploadHint")}</div>
  {:else if session.renderError}
    <div class="field__error_ai-generated">
      {#if errorNode}{errorNode}: {/if}{errorText(session.renderError)}
    </div>
  {:else if session.rendered}
    <!-- rendered at the stored image size, shown scaled down -->
    <img class="transparency" src={session.rendered.url} alt={t("output.renderAlt")} style="width: 100%" />
  {/if}
</fieldset>
