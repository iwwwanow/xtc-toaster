<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  // param → factor: every param wired into its one input takes this share of its own range, min + factor · (max − min)
  // (graphAtFrame). The share is a param itself — its handle on the right goes to a track (all of them move) or into a
  // value / factor
  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"factor">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.factor}</h6></legend>
  <Slider
    label={t("param.factor")}
    hint={t("param.factorHint")}
    node={id}
    param="factor"
    bounds={PARAMS.factor.factor}
    step={0.01}
    value={data.factor}
    onchange={(factor) => session.setNodeData(id, { factor })}
  />
</fieldset>
