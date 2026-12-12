<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"selectBright">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.selectBright}</h6></legend>
  <Slider
    label={t("param.value")}
    node={id}
    param="value"
    bounds={PARAMS.selectBright.value}
    step={1}
    value={data.value}
    onchange={(value) => session.setNodeData(id, { ...data, value })}
  />
  <Slider
    label={t("param.tolerance")}
    node={id}
    param="tolerance"
    bounds={PARAMS.selectBright.tolerance}
    step={1}
    value={data.tolerance}
    onchange={(tolerance) => session.setNodeData(id, { ...data, tolerance })}
  />
</fieldset>
