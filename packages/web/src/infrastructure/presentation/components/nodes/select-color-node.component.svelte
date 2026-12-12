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
  let { id, data }: NodeProps<ViewNodeOf<"selectColor">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.selectColor}</h6></legend>
  <Slider
    label={t("param.hue")}
    node={id}
    param="hue"
    bounds={PARAMS.selectColor.hue}
    step={1}
    value={data.hue}
    onchange={(hue) => session.setNodeData(id, { ...data, hue })}
  />
  <Slider
    label={t("param.tolerance")}
    node={id}
    param="tolerance"
    bounds={PARAMS.selectColor.tolerance}
    step={1}
    value={data.tolerance}
    onchange={(tolerance) => session.setNodeData(id, { ...data, tolerance })}
  />
</fieldset>
