<script lang="ts">
  import { Handle, Position, type NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS, type FlowNodeOf } from "../../../application";
  import { session } from "../../state/editor.store.svelte";
  import { Slider } from "../controls";

  let { id, data }: NodeProps<FlowNodeOf<"opacity">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.opacity}</h6></legend>
  <Slider
    label="opacity"
    node={id}
    param="opacity"
    bounds={PARAMS.opacity.opacity}
    step={0.05}
    value={data.opacity}
    onchange={(opacity) => session.setNodeData(id, { ...data, opacity })}
  />
</fieldset>
