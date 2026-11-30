<script lang="ts">
  import { Handle, Position, type NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS, type FlowNodeOf } from "../../../application";
  import { session } from "../../state/editor.store.svelte";
  import { Slider } from "../controls";

  let { id, data }: NodeProps<FlowNodeOf<"selectColor">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.selectColor}</h6></legend>
  <Slider
    label="hue"
    node={id}
    param="hue"
    bounds={PARAMS.selectColor.hue}
    step={1}
    value={data.hue}
    onchange={(hue) => session.setNodeData(id, { ...data, hue })}
  />
  <Slider
    label="tolerance"
    node={id}
    param="tolerance"
    bounds={PARAMS.selectColor.tolerance}
    step={1}
    value={data.tolerance}
    onchange={(tolerance) => session.setNodeData(id, { ...data, tolerance })}
  />
</fieldset>
