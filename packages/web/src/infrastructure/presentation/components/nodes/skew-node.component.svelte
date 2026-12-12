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
  let { id, data }: NodeProps<ViewNodeOf<"skew">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.skew}</h6></legend>
  <Slider
    label={t("param.skewX")}
    hint={t("param.skewXHint")}
    node={id}
    param="x"
    bounds={PARAMS.skew.x}
    step={1}
    value={data.x}
    onchange={(x) => session.setNodeData(id, { ...data, x })}
  />
  <Slider
    label={t("param.skewY")}
    hint={t("param.skewYHint")}
    node={id}
    param="y"
    bounds={PARAMS.skew.y}
    step={1}
    value={data.y}
    onchange={(y) => session.setNodeData(id, { ...data, y })}
  />
</fieldset>
