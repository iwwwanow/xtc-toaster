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
  let { id, data }: NodeProps<ViewNodeOf<"blur">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.blur}</h6></legend>
  <Slider
    label={t("param.radius")}
    hint={t("param.radiusHint")}
    node={id}
    param="radius"
    bounds={PARAMS.blur.radius}
    step={1}
    value={data.radius}
    onchange={(radius) => session.setNodeData(id, { ...data, radius })}
  />
</fieldset>
