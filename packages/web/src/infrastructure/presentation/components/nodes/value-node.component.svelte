<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  // param → value: every param wired into its one input takes the number, clamped to its own bounds (graphAtFrame).
  // The number is a param itself — its handle on the right goes to a track (all of them move) or another value
  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"value">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.value}</h6></legend>
  <Slider
    label={t("param.value")}
    hint={t("param.valueHint")}
    node={id}
    param="value"
    bounds={PARAMS.value.value}
    step={0.01}
    value={data.value}
    onchange={(value) => session.setNodeData(id, { value })}
  />
</fieldset>
